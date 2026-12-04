import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  existsSync,
  renameSync,
  mkdtempSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname, join, relative } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { z } from 'zod';
import { readThemeZip, writeThemeZip, validateThemeFiles } from './theme-package';
import { confinedPath } from './fs-path';
import type { ThemeBundle } from '../../../packages/shared/src/theme';

const limits = {
  maxArchive: 250_000_000,
  maxExpanded: 250_000_000,
  maxFile: 100_000_000,
  maxFiles: 20000,
  stripRoot: false,
};
const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex');
const metadata = z
  .object({
    schemaVersion: z.literal(1),
    createdAt: z.string(),
    files: z.record(z.string(), z.string().regex(/^[a-f0-9]{64}$/)),
  })
  .strict();
function collect(files: Map<string, Buffer>, directory: string, prefix: string) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Backups cannot follow symbolic links');
    const path = confinedPath(directory, entry.name);
    if (entry.isDirectory()) collect(files, path, `${prefix}${entry.name}/`);
    else if (entry.isFile()) files.set(prefix + entry.name, readFileSync(path));
  }
}
export async function createSiteBackup() {
  const { db, sqlite, dataDir, themeVersions, releases } = await import('./db');
  const { ensureThemeRegistry, exportTheme } = await import('./theme-store');
  const { withPublishLock, reconcilePublication } = await import('./publication');
  ensureThemeRegistry();
  reconcilePublication();
  return withPublishLock(() => {
    const files = new Map<string, Buffer>();
    files.set('zeropress.sqlite', sqlite.serialize());
    for (const version of db.select().from(themeVersions).all())
      files.set(
        `theme-packages/${version.checksum}.zip`,
        exportTheme(version.themeId, version.version),
      );
    if (existsSync(join(dataDir, 'media'))) collect(files, join(dataDir, 'media'), 'media/');
    for (const release of db.select().from(releases).all()) {
      if (release.status === 'ready')
        collect(
          files,
          confinedPath(resolve(dataDir, 'releases'), release.id),
          `releases/${release.id}/`,
        );
      files.set(`snapshots/${release.id}.json`, Buffer.from(release.snapshot));
    }
    for (const filename of ['current.json', 'ai.key'])
      if (existsSync(join(dataDir, filename)))
        files.set(filename, readFileSync(join(dataDir, filename)));
    if (process.env.AI_SECRET_KEY)
      files.set('ai.key', Buffer.from(process.env.AI_SECRET_KEY, 'hex'));
    const size = [...files.values()].reduce((sum, file) => sum + file.length, 0);
    if (size > 240_000_000 || files.size > 19999)
      throw new Error(
        'This installation exceeds the 240 MB portable backup limit. Use a filesystem snapshot with SQLite online backup.',
      );
    files.set(
      'backup.json',
      Buffer.from(
        JSON.stringify({
          schemaVersion: 1,
          createdAt: new Date().toISOString(),
          files: Object.fromEntries([...files].map(([name, value]) => [name, digest(value)])),
        }),
      ),
    );
    return writeThemeZip(files);
  });
}
export async function restoreSiteBackup(archive: Buffer, destination: string) {
  const target = resolve(destination);
  if (existsSync(target))
    throw new Error('Restore destination must be a new, nonexistent directory');
  const files = readThemeZip(archive, limits),
    info = metadata.parse(JSON.parse(files.get('backup.json')?.toString() || 'null'));
  if (files.size !== Object.keys(info.files).length + 1 || !files.has('zeropress.sqlite'))
    throw new Error('Backup files do not match the manifest');
  for (const [name, expected] of Object.entries(info.files)) {
    if (
      !/^(?:zeropress\.sqlite|current\.json|ai\.key|theme-packages\/[a-f0-9]{64}\.zip|media\/[a-zA-Z0-9_.-]+|snapshots\/[a-f0-9-]{36}\.json|releases\/[a-f0-9-]{36}\/.+)$/.test(
        name,
      )
    )
      throw new Error('Unexpected backup entry');
    const file = files.get(name);
    if (!file || digest(file) !== expected) throw new Error(`Backup checksum failed: ${name}`);
  }
  const inspection = mkdtempSync(join(tmpdir(), 'zeropress-backup-'));
  writeFileSync(join(inspection, 'zeropress.sqlite'), files.get('zeropress.sqlite')!);
  const database = new Database(join(inspection, 'zeropress.sqlite'));
  let versions: any[], releases: any[];
  try {
    if (
      database.pragma('integrity_check', { simple: true }) !== 'ok' ||
      (database.pragma('foreign_key_check') as unknown[]).length
    )
      throw new Error('Backup database integrity check failed');
    versions = database.prepare('SELECT * FROM theme_versions').all();
    releases = database.prepare('SELECT id,status FROM releases').all();
  } finally {
    database.close();
    rmSync(confinedPath(tmpdir(), relative(tmpdir(), inspection)), {
      recursive: true,
      force: true,
    });
  }
  const themes: { id: string; version: string; files: Map<string, Buffer> }[] = [];
  const verified = new Map<string, { bundle: ThemeBundle; checksum: string }>();
  const visiting = new Set<string>();
  const verifyVersion = async (
    version: any,
  ): Promise<{ bundle: ThemeBundle; checksum: string }> => {
    const key = `${version.theme_id}@${version.version}`;
    if (verified.has(key)) return verified.get(key)!;
    if (visiting.has(key) || visiting.size >= 9) throw new Error('Invalid backup parent chain');
    visiting.add(key);
    const stored: ThemeBundle = JSON.parse(version.bundle);
    const pin = stored.lineage?.[0];
    if (pin) {
      const parent = versions.find(
        (row) =>
          row.theme_id === pin.id && row.version === pin.version && row.checksum === pin.checksum,
      );
      if (!parent) throw new Error('A pinned parent package is missing');
      await verifyVersion(parent);
    }
    const archive = files.get(`theme-packages/${version.checksum}.zip`);
    if (!archive) throw new Error('A referenced theme package is missing');
    const packageFiles = readThemeZip(archive),
      result = await validateThemeFiles(packageFiles, {
        resolveParent: (id, range) => {
          const parent = pin && verified.get(`${pin.id}@${pin.version}`);
          if (!parent || pin!.id !== id) throw new Error('Backup parent pin is invalid');
          return parent;
        },
      });
    if (
      result.checksum !== version.checksum ||
      result.bundle.manifest.id !== version.theme_id ||
      result.bundle.manifest.version !== version.version
    )
      throw new Error('Theme package does not match the backup database');
    themes.push({ id: version.theme_id, version: version.version, files: packageFiles });
    if (JSON.stringify(result.bundle.lineage || []) !== JSON.stringify(stored.lineage || []))
      throw new Error('Backup parent pins do not match their packages');
    visiting.delete(key);
    verified.set(key, result);
    return result;
  };
  for (const version of versions) await verifyVersion(version);
  for (const release of releases)
    if (release.status === 'ready' && !files.has(`releases/${release.id}/index.html`))
      throw new Error('A retained release is missing');
  if (files.has('current.json')) {
    const pointer = JSON.parse(files.get('current.json')!.toString());
    if (!releases.some((release) => release.id === pointer.id && release.status === 'ready'))
      throw new Error('Backup release pointer is invalid');
  }
  mkdirSync(dirname(target), { recursive: true });
  const stage = confinedPath(dirname(target), `.zeropress-restore-${randomUUID()}`);
  mkdirSync(stage);
  for (const [name, value] of files) {
    if (name === 'backup.json' || name.startsWith('theme-packages/')) continue;
    const path = confinedPath(stage, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, value, { flag: 'wx', mode: 0o600 });
  }
  for (const theme of themes)
    for (const [name, value] of theme.files) {
      const path = confinedPath(stage, 'themes', theme.id, theme.version, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, value, { flag: 'wx' });
    }
  const restored = new Database(join(stage, 'zeropress.sqlite'));
  try {
    restored.exec(
      "DELETE FROM theme_previews; DELETE FROM sessions; DELETE FROM options WHERE key='publish-lock'; UPDATE releases SET status='queued' WHERE status='building'; UPDATE outbox SET dispatched=0 WHERE release_id IN (SELECT id FROM releases WHERE status='queued');",
    );
  } finally {
    restored.close();
  }
  renameSync(stage, target);
  return {
    destination: target,
    themes: themes.length,
    releases: releases.filter((release) => release.status === 'ready').length,
  };
}
