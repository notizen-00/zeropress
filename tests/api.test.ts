import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import Database from 'better-sqlite3';
import { builtinThemes } from '../themes';
import { themeFiles, writeThemeZip } from '../apps/api/src/theme-package';

test(
  'API workflow: setup, sessions, CSRF, content revisions, RBAC, outbox, import and backup',
  { timeout: 60000 },
  async () => {
    const data = mkdtempSync(join(tmpdir(), 'zeropress-api-')),
      port = 4127;
    const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/src/main.ts'], {
      cwd: resolve('.'),
      env: {
        ...process.env,
        DATA_DIR: data,
        PORT: String(port),
        HOST: '127.0.0.1',
        LOG_LEVEL: 'error',
      },
      stdio: 'pipe',
      windowsHide: true,
    });
    let output = '';
    child.stderr.on('data', (chunk) => (output += chunk.toString()));
    child.stdout.on('data', (chunk) => (output += chunk.toString()));
    let cookie = '',
      csrf = '';
    async function request(
      path: string,
      method = 'GET',
      body?: unknown,
      custom?: Record<string, string>,
    ) {
      const response = await fetch(`http://127.0.0.1:${port}/api/${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          cookie,
          'x-csrf-token': csrf,
          ...custom,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { response, data: await response.json() };
    }
    try {
      let ready = false;
      for (let i = 0; i < 300; i++) {
        try {
          if ((await request('auth/status')).response.ok) {
            ready = true;
            break;
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 100));
      }
      assert.ok(ready, output);
      assert.equal((await request('content')).response.status, 401);
      const setup = await request('auth/setup', 'POST', {
        name: 'Alex',
        email: 'alex@example.test',
        password: 'a-good-long-password',
        siteTitle: 'Test Journal',
        samples: false,
      });
      assert.equal(setup.response.status, 201, JSON.stringify(setup.data));
      cookie = setup.response.headers.get('set-cookie')!.split(';')[0];
      csrf = setup.data.csrf;
      assert.equal('password' in setup.data.user, false);
      const registry = await request('v1/themes');
      assert.equal(registry.data.success, true);
      assert.deepEqual(registry.data.data.map((theme: any) => theme.id).sort(), builtinThemes.map(theme => theme.manifest.id).sort());
      assert.ok(registry.data.data.some((theme: any) => theme.id === 'zeropress-materialyou'));
      const themeState = (await request('v1/themes/zeropress-studio/settings')).data.data;
      assert.equal(
        (
          await request('v1/themes/zeropress-studio/settings', 'PATCH', {
            revision: 0,
            draft: themeState.draft,
          })
        ).response.status,
        400,
      );
      assert.equal(
        (
          await request('v1/themes/zeropress-studio/settings', 'PATCH', {
            revision: 99,
            draft: themeState.draft,
          })
        ).response.status,
        409,
      );
      assert.equal(
        (
          await request(
            'v1/themes/zeropress-studio/preview',
            'POST',
            { draft: true },
            { 'x-csrf-token': '' },
          )
        ).response.status,
        403,
      );
      const preview = (await request('v1/themes/zeropress-studio/preview', 'POST', { draft: true }))
        .data.data;
      const anonymousPreview = await fetch(
        `http://127.0.0.1:${port}/api/v1/previews/${preview.token}`,
      );
      assert.equal(anonymousPreview.status, 200);
      assert.equal(anonymousPreview.headers.get('cache-control'), 'private, no-store');
      assert.equal(
        (await fetch(`http://127.0.0.1:${port}/api/v1/previews/${'x'.repeat(43)}`)).status,
        401,
      );
      const packageTheme = structuredClone(builtinThemes[0]);
      packageTheme.manifest.id = 'api-package';
      const form = new FormData();
      form.append('file', new Blob([writeThemeZip(themeFiles(packageTheme))]), 'api-package.zip');
      const upload = await fetch(`http://127.0.0.1:${port}/api/v1/themes/install`, {
        method: 'POST',
        headers: { cookie, 'x-csrf-token': csrf },
        body: form,
      });
      assert.equal(upload.status, 201, await upload.text());
      assert.equal((await request('v1/themes/api-package')).data.data.active, false);
      const privateImage = await fetch(`http://127.0.0.1:${port}/uploads/sample-landscape.svg`, {
        headers: { cookie },
      });
      assert.equal(privateImage.status, 200, (await privateImage.text()) + output);
      assert.equal(
        (
          await fetch(`http://127.0.0.1:${port}/uploads/sample-landscape.svg`, {
            headers: { cookie: 'zp_session=invalid' },
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await request('auth/setup', 'POST', {
            name: 'Other',
            email: 'other@example.test',
            password: 'a-good-long-password',
            siteTitle: 'Other',
          })
        ).response.status,
        409,
      );
      assert.equal(
        (await request('content', 'POST', { title: 'Hi', slug: 'hi' }, { 'x-csrf-token': '' }))
          .response.status,
        403,
      );
      assert.equal(
        (
          await request(
            'content',
            'POST',
            { title: 'Hi', slug: 'hi' },
            { origin: 'https://evil.example' },
          )
        ).response.status,
        403,
      );
      const created = await request('content', 'POST', {
        title: 'A little idea',
        slug: 'a-little-idea',
        blocks: [
          { id: 'p1', type: 'Paragraph', version: 1, props: { text: 'Hello, thoughtful web.' } },
        ],
      });
      assert.equal(created.response.status, 201);
      let item = created.data;
      assert.equal((await request('releases')).data.length, 0, 'Drafts must not queue a build');
      const updated = await request(`content/${item.id}`, 'PUT', {
        ...item,
        title: 'A better idea',
      });
      assert.equal(updated.data.version, 2);
      item = updated.data;
      assert.equal(
        (await request(`content/${item.id}`, 'PUT', { ...item, version: 1 })).response.status,
        409,
      );
      assert.equal(
        (
          await request(`content/${item.id}/autosave`, 'POST', {
            ...item,
            title: 'Private autosave',
          })
        ).response.status,
        201,
      );
      assert.equal((await request(`content/${item.id}`)).data.title, 'A better idea');
      assert.equal((await request(`content/${item.id}/revisions`)).data.length, 3);
      const published = await request(`content/${item.id}`, 'PUT', {
        ...item,
        status: 'published',
      });
      assert.equal(published.data.status, 'published');
      item = published.data;
      const firstRelease = (await request('releases')).data[0];
      assert.equal(firstRelease.status, 'queued');
      assert.equal('snapshot' in firstRelease, false);
      const connection = new Database(join(data, 'zeropress.sqlite'), { readonly: true });
      const snapshot = JSON.parse(
        (
          connection
            .prepare('SELECT snapshot FROM releases WHERE id = ?')
            .get(firstRelease.id) as any
        ).snapshot,
      );
      assert.equal(snapshot.content[0].title, 'A better idea');
      assert.equal(connection.prepare('SELECT * FROM outbox').all().length, 1);
      assert.equal((connection.prepare('SELECT id FROM sessions').get() as any).id.length, 64);
      connection.close();
      const typeResult = await request('content-types', 'POST', {
        id: 'project',
        label: 'Projects',
        singular: 'Project',
        slug: 'projects',
        roles: ['administrator', 'editor'],
        fields: [{ key: 'project_url', label: 'Project URL', type: 'url', required: true }],
      });
      assert.equal(typeResult.response.status, 201, JSON.stringify(typeResult.data));
      const projectResult = await request('content', 'POST', {
        type: 'project',
        title: 'A custom project',
        slug: 'custom-project',
        customFields: { project_url: 'https://example.test/project' },
      });
      assert.equal(projectResult.response.status, 201);
      assert.equal(
        (await request(`content/${projectResult.data.id}/autosave`, 'POST', projectResult.data))
          .response.status,
        201,
      );
      assert.equal(
        (await request(`content/${projectResult.data.id}/revisions`)).data[0].data.customFields
          .project_url,
        'https://example.test/project',
      );
      assert.equal(
        (
          await request('content-types/project', 'PUT', {
            ...typeResult.data,
            fields: [{ ...typeResult.data.fields[0], type: 'number' }],
          })
        ).response.status,
        409,
      );
      assert.equal((await request('content-types/project', 'DELETE')).response.status, 409);
      const contributor = (
        await request('users', 'POST', {
          name: 'Contributor',
          email: 'writer@example.test',
          password: 'another-long-password',
          role: 'contributor',
        })
      ).data;
      assert.ok(contributor.id);
      const adminCookie = cookie,
        adminCsrf = csrf;
      const login = await request('auth/login', 'POST', {
        email: 'writer@example.test',
        password: 'another-long-password',
      });
      cookie = login.response.headers.get('set-cookie')!.split(';')[0];
      csrf = login.data.csrf;
      assert.equal((await request('users')).response.status, 403);
      assert.equal((await request('v1/themes')).response.status, 403);
      assert.equal(
        (
          await request('v1/themes/zeropress-studio/settings', 'PATCH', {
            revision: themeState.revision,
            draft: themeState.draft,
          })
        ).response.status,
        403,
      );
      assert.equal((await request('content-types')).data.length, 0);
      assert.equal(
        (
          await request('content-types', 'POST', {
            id: 'forbidden',
            label: 'Forbidden',
            singular: 'Forbidden',
            slug: 'forbidden',
          })
        ).response.status,
        403,
      );
      assert.equal(
        (
          await request('content', 'POST', {
            type: 'project',
            title: 'Forbidden project',
            slug: 'forbidden-project',
          })
        ).response.status,
        403,
      );
      assert.equal(
        (await request(`content/${projectResult.data.id}/revisions`)).response.status,
        403,
      );
      assert.equal((await request(`content/${item.id}`)).response.status, 403);
      assert.equal(
        (await request('overview')).data.content.length,
        0,
        'Overview must respect ownership',
      );
      assert.equal(
        (
          await request('content', 'POST', {
            title: 'Forbidden publish',
            slug: 'forbidden',
            status: 'published',
          })
        ).response.status,
        403,
      );
      assert.equal(
        (await request('content', 'POST', { title: 'A draft', slug: 'writer-draft' })).response
          .status,
        201,
      );
      cookie = adminCookie;
      csrf = adminCsrf;
      const imported = await request('tools/import', 'POST', {
        version: 1,
        content: [{ title: 'Imported', slug: 'imported', status: 'published' }],
      });
      const relatedImport = await request('tools/import', 'POST', {
        version: 1,
        contentTypes: [
          {
            id: 'linkgroup',
            label: 'Link groups',
            singular: 'Link group',
            slug: 'link-groups',
            fields: [
              { key: 'target', label: 'Target', type: 'relationship', relatedType: 'linktarget' },
            ],
          },
          {
            id: 'linktarget',
            label: 'Link targets',
            singular: 'Link target',
            slug: 'link-targets',
          },
        ],
        content: [
          {
            id: '00000000-0000-4000-8000-000000000001',
            type: 'linkgroup',
            title: 'Imported group',
            slug: 'imported-group',
            customFields: { target: '00000000-0000-4000-8000-000000000002' },
          },
          {
            id: '00000000-0000-4000-8000-000000000002',
            type: 'linktarget',
            title: 'Imported target',
            slug: 'imported-target',
          },
        ],
      });
      assert.equal(relatedImport.response.status, 201, JSON.stringify(relatedImport.data));
      const linkedContent = (await request('content')).data;
      const linkedTarget = linkedContent.find((c: any) => c.slug === 'imported-target');
      await request(`content/${linkedTarget.id}`, 'PUT', { ...linkedTarget, status: 'trash' });
      assert.equal(
        (await request(`content/${linkedTarget.id}`, 'DELETE')).response.status,
        409,
        'Referenced entries cannot be permanently deleted',
      );
      assert.equal(
        linkedContent.find((c: any) => c.slug === 'imported-group').customFields.target,
        linkedContent.find((c: any) => c.slug === 'imported-target').id,
      );
      assert.equal(imported.data.count, 1);
      assert.equal(
        (await request('content')).data.find((c: any) => c.slug === 'imported').status,
        'draft',
      );
      assert.equal(
        (
          await request('tools/import', 'POST', {
            version: 1,
            content: [
              { title: 'Must roll back', slug: 'rollback-me' },
              { title: 'Duplicate', slug: 'imported' },
            ],
          })
        ).response.status,
        409,
      );
      assert.equal(
        (await request('content')).data.some((c: any) => c.slug === 'rollback-me'),
        false,
      );
      const revision = (await request(`content/${item.id}/revisions`)).data.find(
        (r: any) => r.version === 1 && !r.autosave,
      );
      const restored = await request(
        `content/${item.id}/revisions/${revision.id}/restore`,
        'POST',
        {},
      );
      assert.equal(restored.data.title, 'A little idea');
      assert.equal(restored.data.status, 'draft');
      const backup = await fetch(`http://127.0.0.1:${port}/api/tools/backup`, {
        headers: { cookie },
      });
      assert.equal(backup.status, 200);
      assert.equal(
        Buffer.from(await backup.arrayBuffer())
          .subarray(0, 15)
          .toString(),
        'SQLite format 3',
      );
      const trashed = await request(`content/${item.id}`, 'PUT', {
        ...restored.data,
        status: 'trash',
      });
      assert.equal((await request(`content/${trashed.data.id}`, 'DELETE')).response.status, 200);
      assert.equal((await request('auth/logout', 'POST', {})).response.status, 201);
      assert.equal((await request('auth/me')).response.status, 401);
    } finally {
      child.kill();
      await once(child, 'exit');
    }
  },
);
