import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  lstatSync,
  cpSync,
  symlinkSync,
  rmSync,
  watch,
} from 'node:fs';
import { resolve, join, dirname, basename } from 'node:path';
import { randomUUID, generateKeyPairSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import { builtinThemes } from '../themes';
import { themeManifestSchema, themeDraftSchema } from '../packages/shared/src/theme';
import {
  themeFiles,
  validateThemeFiles,
  readThemeZip,
  writeThemeZip,
  type ThemeFiles,
} from '../apps/api/src/theme-package';
import { signThemeFiles, verifyThemeSignature, themeKeyId } from '../apps/api/src/theme-signature';
import { confinedPath } from '../apps/api/src/fs-path';
import { importThemeDesign } from '../apps/api/src/theme-import';
import { compileMaterialColors } from '../apps/api/src/material-colors';
import { compileThemeSource, readThemeDirectory } from './theme-source';

const semver = require('semver');
const root = resolve(__dirname, '..');
function readPackage(path: string): ThemeFiles {
  const source = resolve(path);
  if (lstatSync(source).isSymbolicLink()) throw new Error('Symbolic links are not theme packages');
  if (lstatSync(source).isFile()) return readThemeZip(readFileSync(source));
  return readThemeDirectory(source);
}
async function resolvePackage(source: string, parents: string[]) {
  const packages = await Promise.all(
    [source, ...parents].map(async (path) => ({
      files: lstatSync(path).isDirectory()
        ? await compileThemeSource(path, readThemeDirectory(path))
        : readPackage(path),
      path,
    })),
  );
  const resolved = new Map<string, Awaited<ReturnType<typeof validateThemeFiles>>>(),
    visiting = new Set<string>();
  const load = async (
    entry: (typeof packages)[number],
  ): Promise<Awaited<ReturnType<typeof validateThemeFiles>>> => {
    if (resolved.has(entry.path)) return resolved.get(entry.path)!;
    if (visiting.has(entry.path) || visiting.size >= 9) throw new Error('Circular parent packages');
    visiting.add(entry.path);
    const manifest = themeManifestSchema.parse(
      JSON.parse(entry.files.get('manifest.json')?.toString() || 'null'),
    );
    let parent: Awaited<ReturnType<typeof validateThemeFiles>> | undefined;
    if (manifest.parent) {
      const compatible = packages
        .filter((candidate) => {
          const info = JSON.parse(candidate.files.get('manifest.json')?.toString() || 'null');
          return (
            info?.id === manifest.parent!.id &&
            semver.valid(info.version) &&
            semver.satisfies(info.version, manifest.parent!.version)
          );
        })
        .sort((a, b) =>
          semver.rcompare(
            JSON.parse(a.files.get('manifest.json')!.toString()).version,
            JSON.parse(b.files.get('manifest.json')!.toString()).version,
          ),
        );
      if (!compatible[0]) throw new Error('Supply every required parent ZIP with --parent');
      parent = await load(compatible[0]);
    }
    const result = await validateThemeFiles(entry.files, {
      resolveParent: () => {
        if (!parent) throw new Error('Parent is missing');
        return parent;
      },
    });
    resolved.set(entry.path, result);
    visiting.delete(entry.path);
    return result;
  };
  const result = await load(packages[0]);
  return { ...result, files: packages[0].files, packages, resolved };
}
function writePackageDirectory(destination: string, files: ThemeFiles) {
  const target = resolve(destination);
  if (existsSync(target)) throw new Error('Destination must be a new directory');
  mkdirSync(target, { recursive: true });
  for (const [name, data] of files) {
    const path = confinedPath(target, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data, { flag: 'wx' });
  }
}
async function main() {
  const {
    positionals: [command = 'help', source, destination],
    values,
  } = parseArgs({
    allowPositionals: true,
    options: {
      id: { type: 'string' },
      parent: { type: 'string', multiple: true },
      key: { type: 'string' },
      public: { type: 'string' },
      url: { type: 'string' },
      port: { type: 'string' },
      tailwind: { type: 'boolean' },
    },
  });
  const parents = values.parent || [];
  if (command === 'help') {
    console.log(
      'zeropress-theme create <id> <new-directory> [--tailwind] [--parent parent.zip]\nvalidate|test <directory-or-zip> [--parent parent.zip]\npack <directory> <new.zip> [--key private.pem] [--parent parent.zip]\nbuild <directory> <new-output-directory> [--parent parent.zip]\ndev <directory> [--port 5174] [--parent parent.zip]\nimport <theme.json-or-zip> <new-directory> --id my-theme\ninstall <zip> [--url http://localhost:4000]\nkeygen <new-key-prefix>\nverify <zip> --public public.pem\nSession authentication for install: ZEROPRESS_SESSION and ZEROPRESS_CSRF.',
    );
    return;
  }
  if (!source) throw new Error('A source or ID is required. Run npm run theme -- help');
  if (command === 'import') {
    if (!destination || !values.id)
      throw new Error('import <theme.json-or-zip> <new-directory> --id my-theme');
    const reportPath = resolve(destination) + '.import-report.json';
    if (existsSync(reportPath)) throw new Error('Import report already exists');
    const result = await importThemeDesign(readFileSync(source), basename(source), values.id);
    writePackageDirectory(destination, result.files);
    writeFileSync(reportPath, JSON.stringify(result.report, null, 2), { flag: 'wx' });
    console.log(reportPath);
    return;
  }
  if (command === 'keygen') {
    const prefix = resolve(source);
    if (existsSync(prefix + '.pem') || existsSync(prefix + '.pub.pem'))
      throw new Error('Key files already exist');
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    mkdirSync(dirname(prefix), { recursive: true });
    writeFileSync(prefix + '.pem', privateKey.export({ type: 'pkcs8', format: 'pem' }), {
      flag: 'wx',
      mode: 0o600,
    });
    writeFileSync(prefix + '.pub.pem', publicKey.export({ type: 'spki', format: 'pem' }), {
      flag: 'wx',
    });
    console.log('Signing key ID: ' + themeKeyId(publicKey));
    return;
  }
  if (command === 'verify') {
    if (!values.public) throw new Error('--public is required');
    console.log(
      'Verified key: ' +
        verifyThemeSignature(readPackage(source), [readFileSync(values.public, 'utf8')], true),
    );
    return;
  }
  if (command === 'create') {
    if (!destination || !/^[a-z][a-z0-9-]{0,79}$/.test(source))
      throw new Error('Provide a lowercase theme ID and a new directory');
    const template = structuredClone(builtinThemes[0]);
    template.manifest = {
      ...template.manifest,
      id: source,
      name: source.split('-').join(' '),
      version: '1.0.0',
    };
    let files: ThemeFiles;
    if (parents.length) {
      const parent = await resolvePackage(parents[0], parents.slice(1));
      template.manifest.parent = {
        id: parent.bundle.manifest.id,
        version: '^' + parent.bundle.manifest.version,
      };
      files = new Map([
        ['manifest.json', Buffer.from(JSON.stringify(template.manifest, null, 2))],
        ['theme.json', Buffer.from('{}')],
      ]);
    } else {
      if (values.tailwind) {
        const main = template.templates['front-page'].blocks.find(
          (block) => block.type === 'core/container',
        );
        if (main) main.className = 'rounded-2xl bg-[var(--zp-color-muted)] p-6 md:p-12';
      }
      files = themeFiles(template);
    }
    if (values.tailwind)
      files.set(
        'src/theme.css',
        Buffer.from(
          '@import "tailwindcss" source(none);\n\n@layer components {\n  .theme-card { transition: transform 160ms ease; }\n  .theme-card:hover { transform: translateY(-3px); }\n}\n',
        ),
      );
    writePackageDirectory(destination, files);
    console.log(resolve(destination));
    return;
  }
  if (command === 'install') {
    const endpoint = new URL(values.url || 'http://localhost:4000');
    if (
      endpoint.username ||
      endpoint.password ||
      (endpoint.protocol !== 'https:' &&
        !(
          endpoint.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
        ))
    )
      throw new Error('Use HTTPS or a local HTTP server');
    if (!process.env.ZEROPRESS_SESSION || !process.env.ZEROPRESS_CSRF)
      throw new Error(
        'Set ZEROPRESS_SESSION and ZEROPRESS_CSRF from your local administrator session',
      );
    const archive = readFileSync(source);
    readThemeZip(archive);
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(archive)]), basename(source));
    const response = await fetch(new URL('/api/v1/themes/install', endpoint), {
      method: 'POST',
      redirect: 'error',
      headers: {
        cookie: 'zp_session=' + process.env.ZEROPRESS_SESSION,
        'x-csrf-token': process.env.ZEROPRESS_CSRF,
      },
      body: form,
      signal: AbortSignal.timeout(30000),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error?.message || result.message || 'Installation failed');
    console.log('Installed ' + result.data.themeId + '@' + result.data.version);
    return;
  }
  if (!['validate', 'test', 'pack', 'build', 'dev'].includes(command))
    throw new Error('Unknown command: ' + command);
  const result = await resolvePackage(source, parents);
  if (command === 'validate') {
    console.log(
      `Valid ${result.bundle.manifest.id}@${result.bundle.manifest.version} (${Object.keys(result.bundle.templates).length} templates)`,
    );
    return;
  }
  if (command === 'pack') {
    if (!destination) throw new Error('Provide a new ZIP destination');
    const files = values.key
      ? signThemeFiles(result.files, readFileSync(values.key, 'utf8'))
      : result.files;
    const path = resolve(destination);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, writeThemeZip(files), { flag: 'wx' });
    console.log(path);
    return;
  }
  if (command === 'build' && (!destination || existsSync(resolve(destination))))
    throw new Error('Provide a new output directory');
  const workspaceRoot = join(root, '.data', 'theme-dev'),
    workspaceId = randomUUID(),
    workspace = confinedPath(workspaceRoot, workspaceId);
  cpSync(join(root, 'apps/public'), workspace, {
    recursive: true,
    filter: (path) =>
      !['node_modules', '.svelte-kit', 'build'].includes(basename(path)) &&
      !basename(path).startsWith('.env'),
  });
  if (existsSync(join(root, 'apps/public/node_modules')))
    symlinkSync(
      join(root, 'apps/public/node_modules'),
      join(workspace, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
  const assets = join(workspace, 'theme-static'),
    snapshot = join(workspace, 'theme-snapshot.json');
  mkdirSync(assets, { recursive: true });
  const update = async () => {
    const current = await resolvePackage(source, parents),
      theme = current.bundle;
    theme.config = compileMaterialColors(theme.config);
    for (const path of theme.assets || []) {
      const owner = theme.assetSources?.[path];
      const entry =
        owner &&
        current.packages.find((entry) => {
          const result = current.resolved.get(entry.path);
          return (
            result?.bundle.manifest.id === owner.id &&
            result.bundle.manifest.version === owner.version &&
            result.checksum === owner.checksum
          );
        });
      const value = (entry?.files || current.files).get(path);
      if (!value) throw new Error('Missing inherited asset: ' + path);
      const target = confinedPath(assets, 'theme-assets', current.checksum, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, value);
    }
    const assetBase = '/theme-assets/' + current.checksum + '/';
    const cssPath = confinedPath(assets, 'theme-assets', current.checksum, 'theme.css');
    mkdirSync(dirname(cssPath), { recursive: true });
    const fonts = (theme.assets || [])
      .filter((path) => path.endsWith('.woff2'))
      .map(
        (path) =>
          `@font-face{font-family:'${basename(path, '.woff2')}';src:url('${assetBase + path}') format('woff2');font-display:swap}`,
      )
      .join('\n');
    writeFileSync(cssPath, fonts + '\n' + (theme.css || ''));
    writeFileSync(
      snapshot,
      JSON.stringify({
        settings: {
          title: theme.manifest.name,
          tagline: 'Local theme preview',
          url: 'http://localhost:' + (values.port || '5174'),
          language: 'en',
          timezone: 'UTC',
          postsPerPage: 12,
          theme: theme.manifest.id,
          accent: theme.config.settings.colors.primary,
          description: '',
          indexing: false,
          menus: [],
        },
        content: [],
        contentTypes: [],
        datasets: [],
        taxonomies: [],
        generatedAt: new Date().toISOString(),
        theme: {
          ...theme,
          checksum: current.checksum,
          revision: 1,
          draft: themeDraftSchema.parse({}),
          assetBase,
        },
      }),
    );
  };
  try {
    await update();
    const child = spawn(
      process.execPath,
      [
        join(root, 'node_modules/vite/bin/vite.js'),
        ...(command !== 'dev'
          ? ['build']
          : ['--host', '127.0.0.1', '--port', values.port || '5174', '--strictPort']),
      ],
      {
        cwd: workspace,
        stdio: 'inherit',
        windowsHide: true,
        env: {
          ...Object.fromEntries(
            ['PATH', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'COMSPEC', 'PATHEXT'].flatMap((key) =>
              process.env[key] ? [[key, process.env[key]!]] : [],
            ),
          ),
          SNAPSHOT_PATH: snapshot,
          BUILD_ASSETS_DIR: assets,
          RELEASE_DIR: join(workspace, 'build'),
          THEME_DEV_SNAPSHOT: command === 'dev' ? snapshot : '',
        },
      },
    );
    let timer: ReturnType<typeof setTimeout>;
    const watchers =
      command === 'dev'
        ? [source, ...parents]
            .filter((path) => lstatSync(path).isDirectory())
            .map((path) =>
              watch(resolve(path), { recursive: true }, () => {
                clearTimeout(timer);
                timer = setTimeout(() => {
                  void update().catch((error) => console.error(error.message));
                }, 150);
              }),
            )
        : [];
    const stop = () => child.kill();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    try {
      await new Promise<void>((done, reject) => {
        child.on('error', reject);
        child.on('exit', (code) =>
          code === 0
            ? done()
            : reject(new Error('Theme preview/build stopped with exit code ' + code)),
        );
      });
      if (command === 'test') {
        for (const file of [
          'index.html',
          '__zeropress-404/index.html',
          'sitemap.xml',
          'feed.xml',
          'robots.txt',
        ])
          if (!existsSync(join(workspace, 'build', file)))
            throw new Error('Missing preview artifact: ' + file);
        const html = readFileSync(join(workspace, 'build/index.html'), 'utf8');
        if (!html.includes('rel="canonical"') || html.includes('data-zp-error='))
          throw new Error('Theme render self-check failed');
        console.log('Theme static-render checks passed');
      }
      if (command === 'build') {
        mkdirSync(dirname(resolve(destination!)), { recursive: true });
        cpSync(join(workspace, 'build'), resolve(destination!), {
          recursive: true,
          errorOnExist: true,
          force: false,
        });
        console.log(resolve(destination!));
      }
    } finally {
      watchers.forEach((watcher) => watcher.close());
      clearTimeout(timer!);
      process.removeListener('SIGINT', stop);
      process.removeListener('SIGTERM', stop);
    }
  } finally {
    rmSync(confinedPath(workspaceRoot, workspaceId), { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
