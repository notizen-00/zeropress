import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';

test(
  'static release snapshots, validation, failure isolation, rollback and scheduled publication',
  { timeout: 90000 },
  async () => {
    const path = mkdtempSync(join(tmpdir(), 'zeropress-build-'));
    process.env.DATA_DIR = path;
    const database = await import('../apps/api/src/db');
    const { db, users, options, contents, releases, outbox, now, sqlite } = database;
    const { saveContent } = await import('../apps/api/src/content');
    const {
      queueRelease,
      makeSnapshot,
      buildRelease,
      activeRelease,
      activateRelease,
      publishScheduled,
    } = await import('../apps/api/src/publishing');
    const { ensureSampleImages } = await import('../apps/api/src/sample-images');
    const user = {
      id: 'alex',
      name: 'Alex',
      email: 'alex@example.test',
      role: 'administrator' as const,
      createdAt: now(),
    };
    db.insert(users)
      .values({ ...user, password: 'test-hash' })
      .run();
    const settings = db.select().from(options).where(eq(options.key, 'settings')).get()!.value;
    settings.menus = [{ label: 'Journal', url: '/' }];
    db.update(options).set({ value: settings }).where(eq(options.key, 'settings')).run();
    ensureSampleImages();
    writeFileSync(join(path, 'media', 'private.txt'), 'PRIVATE FILE');
    saveContent(user, { title: 'A private draft', slug: 'private-draft', status: 'draft' });
    let published = saveContent(user, {
      title: 'A thoughtful story',
      slug: 'a-story',
      status: 'published',
      featuredImage: '/uploads/sample-landscape.svg',
      blocks: [
        {
          id: 'first',
          type: 'Paragraph',
          version: 1,
          props: { text: 'Readable without JavaScript.' },
        },
      ],
    });
    assert.equal(makeSnapshot().content.length, 1);
    const first = db.select().from(releases).get()!;
    const { saveContentType } = await import('../apps/api/src/content-types');
    saveContentType({
      id: 'product',
      label: 'Products',
      singular: 'Product',
      slug: 'products',
      fields: [
        { key: 'price', label: 'Price', type: 'currency' },
        { key: 'internal', label: 'Internal reference', type: 'text', public: false },
        { key: 'related', label: 'Read the story', type: 'relationship', relatedType: 'post' },
        {
          key: 'specs',
          label: 'Specifications',
          type: 'repeater',
          fields: [
            { key: 'feature', label: 'Feature', type: 'text' },
            { key: 'secret', label: 'Secret', type: 'text', public: false },
          ],
        },
      ],
    });
    saveContent(user, {
      type: 'product',
      title: 'An everyday notebook',
      slug: 'everyday-notebook',
      status: 'published',
      customFields: {
        price: { amount: 12000, currency: 'IDR' },
        internal: 'PRIVATE-PRODUCT-REFERENCE',
        related: published.id,
        specs: [{ feature: 'Recycled paper', secret: 'PRIVATE-SUBFIELD' }],
      },
    });
    published = saveContent(user, { ...published, title: 'A second version' }, published.id);
    assert.equal(
      JSON.parse(first.snapshot).content[0].title,
      'A thoughtful story',
      'Queued snapshot must be immutable',
    );
    await buildRelease(first.id).catch(() => {
      throw new Error(
        db.select().from(releases).where(eq(releases.id, first.id)).get()!.log.slice(-5000),
      );
    });
    assert.equal(activeRelease(), first.id);
    const html = readFileSync(join(path, 'releases', first.id, 'a-story', 'index.html'), 'utf8');
    assert.ok(html.includes('Readable without JavaScript.'));
    assert.ok(html.includes('application/ld+json'));
    assert.ok(html.includes('rel="canonical"'));
    assert.ok(!html.includes('type="module"'));
    assert.ok(!html.includes('/api/'));
    assert.ok(!existsSync(join(path, 'releases', first.id, 'private-draft')));
    assert.ok(!existsSync(join(path, 'releases', first.id, 'uploads', 'private.txt')));
    assert.ok(existsSync(join(path, 'releases', first.id, 'uploads', 'sample-landscape.svg')));
    assert.ok(
      readFileSync(join(path, 'releases', first.id, 'sitemap.xml'), 'utf8').includes('/a-story/'),
    );
    const second = db
      .select()
      .from(releases)
      .all()
      .find((r) => r.id !== first.id)!;
    await buildRelease(second.id);
    const productHtml = readFileSync(
      join(path, 'releases', second.id, 'products', 'everyday-notebook', 'index.html'),
      'utf8',
    );
    assert.ok(productHtml.includes('Recycled paper'));
    assert.ok(productHtml.includes('/a-story/'));
    assert.ok(!productHtml.includes('PRIVATE-PRODUCT-REFERENCE'));
    assert.ok(!productHtml.includes('PRIVATE-SUBFIELD'));
    assert.ok(!productHtml.includes('Internal reference'));
    const archive = readFileSync(
      join(path, 'releases', second.id, 'products', 'index.html'),
      'utf8',
    );
    assert.ok(archive.includes('/products/everyday-notebook/'));
    assert.ok(
      readFileSync(join(path, 'releases', second.id, 'sitemap.xml'), 'utf8').includes(
        '/products/everyday-notebook/',
      ),
    );
    assert.equal(activeRelease(), second.id);
    activateRelease(first.id);
    assert.equal(activeRelease(), first.id);
    const { themeDirectory, publishedThemeSnapshot } = await import('../apps/api/src/theme-store');
    const currentTheme = publishedThemeSnapshot(),
      manifestPath = join(
        themeDirectory(currentTheme.manifest.id, currentTheme.manifest.version),
        'manifest.json',
      ),
      originalManifest = readFileSync(manifestPath);
    const broken = queueRelease('Deliberately corrupted theme artifact');
    writeFileSync(manifestPath, '{}');
    await assert.rejects(buildRelease(broken));
    writeFileSync(manifestPath, originalManifest);
    assert.equal(activeRelease(), first.id, 'Failed builds must not replace a working site');
    assert.equal(db.select().from(releases).where(eq(releases.id, broken)).get()!.status, 'failed');
    db.update(options).set({ value: settings }).where(eq(options.key, 'settings')).run();
    const scheduled = saveContent(user, {
      title: 'A scheduled story',
      slug: 'scheduled',
      status: 'scheduled',
      scheduledAt: new Date(Date.now() + 60000).toISOString(),
    });
    db.update(contents)
      .set({ data: { ...scheduled, scheduledAt: new Date(Date.now() - 1000).toISOString() } })
      .where(eq(contents.id, scheduled.id))
      .run();
    publishScheduled();
    assert.equal(
      db.select().from(contents).where(eq(contents.id, scheduled.id)).get()!.status,
      'published',
    );
    assert.ok(db.select().from(outbox).all().length >= 4);
    sqlite.close();
  },
);
