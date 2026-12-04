import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ContentInput, Settings, User, Dataset } from '../../../packages/shared/src/index';
import type { ThemeBundle, ThemeDraft, NavigationItem } from '../../../packages/shared/src/theme';

if (existsSync(resolve('.env'))) process.loadEnvFile(resolve('.env'));
export const dataDir = resolve(process.env.DATA_DIR || '.data');
for (const dir of ['', 'media', 'releases', 'snapshots', 'backups'])
  mkdirSync(join(dataDir, dir), { recursive: true });
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  role: text('role').$type<User['role']>().notNull(),
  createdAt: text('created_at').notNull(),
});
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  csrf: text('csrf').notNull(),
  expiresAt: integer('expires_at').notNull(),
});
export const contents = sqliteTable('contents', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  slug: text('slug').notNull().unique(),
  status: text('status').notNull(),
  authorId: text('author_id')
    .notNull()
    .references(() => users.id),
  data: text('data', { mode: 'json' }).$type<ContentInput>().notNull(),
  version: integer('version').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  publishedAt: text('published_at'),
});
export const revisions = sqliteTable('revisions', {
  id: text('id').primaryKey(),
  contentId: text('content_id')
    .notNull()
    .references(() => contents.id, { onDelete: 'cascade' }),
  data: text('data', { mode: 'json' }).$type<ContentInput>().notNull(),
  version: integer('version').notNull(),
  createdAt: text('created_at').notNull(),
  autosave: integer('autosave', { mode: 'boolean' }).notNull().default(false),
});
export const options = sqliteTable('options', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).$type<any>().notNull(),
});
export const datasets = sqliteTable('datasets', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  columns: text('columns', { mode: 'json' }).$type<string[]>().notNull(),
  rows: text('rows', { mode: 'json' }).$type<Dataset['rows']>().notNull(),
  createdAt: text('created_at').notNull(),
});
export const media = sqliteTable('media', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  filename: text('filename').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  alt: text('alt').notNull().default(''),
  createdAt: text('created_at').notNull(),
});
export const releases = sqliteTable('releases', {
  id: text('id').primaryKey(),
  status: text('status').notNull(),
  reason: text('reason').notNull(),
  snapshot: text('snapshot').notNull(),
  log: text('log').notNull().default(''),
  pageCount: integer('page_count').notNull().default(0),
  createdAt: text('created_at').notNull(),
  completedAt: text('completed_at'),
  buildRevision: integer('build_revision').notNull().default(0),
  kind: text('kind').notNull().default('site.build.full'),
  operationId: text('operation_id'),
  themeVersionId: text('theme_version_id').references(() => themeVersions.id, {
    onDelete: 'restrict',
  }),
});
export const outbox = sqliteTable('outbox', {
  id: text('id').primaryKey(),
  releaseId: text('release_id')
    .notNull()
    .references(() => releases.id),
  dispatched: integer('dispatched', { mode: 'boolean' }).notNull().default(false),
});
export const audit = sqliteTable('audit', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  createdAt: text('created_at').notNull(),
});
export const taxonomies = sqliteTable('taxonomies', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  parentId: text('parent_id'),
});
export const comments = sqliteTable('comments', {
  id: text('id').primaryKey(),
  contentId: text('content_id')
    .notNull()
    .references(() => contents.id, { onDelete: 'cascade' }),
  author: text('author').notNull(),
  email: text('email').notNull(),
  body: text('body').notNull(),
  status: text('status').notNull(),
  createdAt: text('created_at').notNull(),
});
export const installedThemes = sqliteTable('themes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  author: text('author').notNull(),
  createdAt: text('created_at').notNull(),
});
export const themeVersions = sqliteTable('theme_versions', {
  id: text('id').primaryKey(),
  themeId: text('theme_id')
    .notNull()
    .references(() => installedThemes.id, { onDelete: 'restrict' }),
  version: text('version').notNull(),
  checksum: text('checksum').notNull(),
  bundle: text('bundle', { mode: 'json' }).$type<ThemeBundle>().notNull(),
  artifactPath: text('artifact_path').notNull(),
  createdAt: text('created_at').notNull(),
});
export const themeSettings = sqliteTable('theme_settings', {
  themeId: text('theme_id')
    .primaryKey()
    .references(() => installedThemes.id, { onDelete: 'cascade' }),
  versionId: text('version_id')
    .notNull()
    .references(() => themeVersions.id),
  revision: integer('revision').notNull().default(1),
  draft: text('draft', { mode: 'json' }).$type<ThemeDraft>().notNull(),
  published: text('published', { mode: 'json' }).$type<ThemeDraft>().notNull(),
  publishedRevision: integer('published_revision').notNull().default(1),
  updatedAt: text('updated_at').notNull(),
});
export const themeRevisions = sqliteTable('theme_revisions', {
  id: text('id').primaryKey(),
  themeId: text('theme_id')
    .notNull()
    .references(() => installedThemes.id, { onDelete: 'cascade' }),
  revision: integer('revision').notNull(),
  data: text('data', { mode: 'json' }).$type<ThemeDraft>().notNull(),
  createdAt: text('created_at').notNull(),
  userId: text('user_id').references(() => users.id),
});
export const themeOperations = sqliteTable('theme_activations', {
  id: text('id').primaryKey(),
  themeVersionId: text('theme_version_id')
    .notNull()
    .references(() => themeVersions.id),
  userId: text('user_id').references(() => users.id),
  status: text('status').notNull(),
  revision: integer('revision').notNull(),
  releaseId: text('release_id').references(() => releases.id),
  key: text('idempotency_key').notNull().unique(),
  error: text('error').notNull().default(''),
  createdAt: text('created_at').notNull(),
  completedAt: text('completed_at'),
  sourceHash: text('source_hash').notNull().default(''),
});
export const publishIntents = sqliteTable('publish_intents', {
  id: text('id').primaryKey(),
  releaseId: text('release_id')
    .notNull()
    .references(() => releases.id),
  revision: integer('revision').notNull(),
  status: text('status').notNull(),
  createdAt: text('created_at').notNull(),
  completedAt: text('completed_at'),
});
export const navigationMenus = sqliteTable('navigations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  revision: integer('revision').notNull(),
  publishedRevision: integer('published_revision').notNull(),
  items: text('items', { mode: 'json' }).$type<NavigationItem[]>().notNull(),
  published: text('published', { mode: 'json' }).$type<NavigationItem[]>().notNull(),
  updatedAt: text('updated_at').notNull(),
});
export const datasetVersions = sqliteTable('dataset_versions', {
  id: text('id').primaryKey(),
  datasetId: text('dataset_id')
    .notNull()
    .references(() => datasets.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  data: text('data', { mode: 'json' }).$type<Dataset>().notNull(),
  publicColumns: text('public_columns', { mode: 'json' }).$type<string[]>().notNull(),
  aiColumns: text('ai_columns', { mode: 'json' }).$type<string[]>().notNull(),
  createdAt: text('created_at').notNull(),
});
export const themePreviews = sqliteTable('theme_previews', {
  token: text('token').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  snapshot: text('snapshot').notNull(),
  expiresAt: integer('expires_at').notNull(),
});
export const sqlite = new Database(join(dataDir, 'zeropress.sqlite'));
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('busy_timeout = 5000');
sqlite.exec(`
 CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL, created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS contents (id TEXT PRIMARY KEY, type TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, status TEXT NOT NULL, author_id TEXT NOT NULL REFERENCES users(id), data TEXT NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, published_at TEXT);
 CREATE TABLE IF NOT EXISTS revisions (id TEXT PRIMARY KEY, content_id TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE, data TEXT NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL, autosave INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS options (key TEXT PRIMARY KEY, value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS datasets (id TEXT PRIMARY KEY, name TEXT NOT NULL, columns TEXT NOT NULL, rows TEXT NOT NULL, created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, name TEXT NOT NULL, filename TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, alt TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS releases (id TEXT PRIMARY KEY, status TEXT NOT NULL, reason TEXT NOT NULL, snapshot TEXT NOT NULL, log TEXT NOT NULL DEFAULT '', page_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, completed_at TEXT);
 CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, release_id TEXT NOT NULL REFERENCES releases(id), dispatched INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS audit (id TEXT PRIMARY KEY, user_id TEXT, action TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS taxonomies (id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, description TEXT NOT NULL DEFAULT '', parent_id TEXT);
 CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, content_id TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE, author TEXT NOT NULL, email TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS content_status ON contents(status,type);
 CREATE INDEX IF NOT EXISTS revision_content ON revisions(content_id,created_at);
 CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);
`);
if ((sqlite.pragma('user_version', { simple: true }) as number) < 2) {
  sqlite.transaction(() => {
    sqlite.exec(`
      CREATE TABLE themes (id TEXT PRIMARY KEY, name TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE theme_versions (id TEXT PRIMARY KEY, theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE RESTRICT, version TEXT NOT NULL, checksum TEXT NOT NULL, bundle TEXT NOT NULL CHECK(json_valid(bundle)), artifact_path TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(theme_id,version));
      CREATE TABLE theme_settings (theme_id TEXT PRIMARY KEY REFERENCES themes(id) ON DELETE CASCADE, version_id TEXT NOT NULL REFERENCES theme_versions(id), revision INTEGER NOT NULL CHECK(revision>0), draft TEXT NOT NULL CHECK(json_valid(draft)), published TEXT NOT NULL CHECK(json_valid(published)), published_revision INTEGER NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE theme_revisions (id TEXT PRIMARY KEY, theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE, revision INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), created_at TEXT NOT NULL, user_id TEXT REFERENCES users(id), UNIQUE(theme_id,revision));
      CREATE TABLE theme_activations (id TEXT PRIMARY KEY, theme_version_id TEXT NOT NULL REFERENCES theme_versions(id), user_id TEXT REFERENCES users(id), status TEXT NOT NULL, revision INTEGER NOT NULL, release_id TEXT REFERENCES releases(id), idempotency_key TEXT NOT NULL UNIQUE, error TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, completed_at TEXT);
      CREATE TABLE publish_intents (id TEXT PRIMARY KEY, release_id TEXT NOT NULL REFERENCES releases(id), revision INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT);
      CREATE TABLE navigations (id TEXT PRIMARY KEY, name TEXT NOT NULL, revision INTEGER NOT NULL, published_revision INTEGER NOT NULL, items TEXT NOT NULL CHECK(json_valid(items)), published TEXT NOT NULL CHECK(json_valid(published)), updated_at TEXT NOT NULL);
      CREATE TABLE dataset_versions (id TEXT PRIMARY KEY, dataset_id TEXT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE, version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), public_columns TEXT NOT NULL CHECK(json_valid(public_columns)), ai_columns TEXT NOT NULL CHECK(json_valid(ai_columns)), created_at TEXT NOT NULL, UNIQUE(dataset_id,version));
      CREATE TABLE theme_previews (token TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, snapshot TEXT NOT NULL, expires_at INTEGER NOT NULL);
      ALTER TABLE releases ADD COLUMN build_revision INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE releases ADD COLUMN kind TEXT NOT NULL DEFAULT 'site.build.full';
      ALTER TABLE releases ADD COLUMN operation_id TEXT;
      ALTER TABLE releases ADD COLUMN theme_version_id TEXT REFERENCES theme_versions(id) ON DELETE RESTRICT;
      CREATE INDEX theme_version_theme ON theme_versions(theme_id,created_at);
      CREATE INDEX theme_revision_theme ON theme_revisions(theme_id,revision);
      CREATE INDEX dataset_version_dataset ON dataset_versions(dataset_id,version);
      CREATE INDEX theme_preview_expiry ON theme_previews(expires_at);
      PRAGMA user_version=2;
    `);
  })();
}
if ((sqlite.pragma('user_version', { simple: true }) as number) < 3) {
  sqlite.transaction(() => {
    const columns = sqlite.pragma('table_info(releases)') as { name: string }[];
    if (!columns.some((column) => column.name === 'theme_version_id'))
      sqlite.exec(
        'ALTER TABLE releases ADD COLUMN theme_version_id TEXT REFERENCES theme_versions(id) ON DELETE RESTRICT',
      );
    sqlite.exec(
      "ALTER TABLE theme_activations ADD COLUMN source_hash TEXT NOT NULL DEFAULT ''; PRAGMA user_version=3;",
    );
  })();
}
if ((sqlite.pragma('user_version', { simple: true }) as number) < 4) {
  sqlite.transaction(() => {
    sqlite.exec(`
      CREATE TABLE builder_revisions (
        content_id TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
        revision INTEGER NOT NULL, content_version INTEGER NOT NULL,
        document TEXT NOT NULL CHECK(json_valid(document)), title TEXT NOT NULL,
        author_id TEXT NOT NULL, action TEXT NOT NULL, mutation TEXT NOT NULL,
        request_hash TEXT NOT NULL, created_at TEXT NOT NULL,
        PRIMARY KEY(content_id,revision), UNIQUE(content_id,author_id,mutation)
      );
      PRAGMA user_version=4;
    `);
  })();
}
export const db = drizzle(sqlite);
export const now = () => new Date().toISOString();
export const id = () => randomUUID();
export function log(userId: string | null, action: string, detail: string) {
  db.insert(audit).values({ id: id(), userId, action, detail, createdAt: now() }).run();
}
export const defaultSettings: Settings = {
  title: 'The Sunday Edit',
  tagline: 'A space for ideas worth sharing.',
  url: process.env.PUBLIC_URL || 'http://localhost:4173',
  language: 'en',
  timezone: 'Asia/Jakarta',
  postsPerPage: 12,
  theme: 'zeropress-studio',
  accent: '#b5482c',
  description: 'Stories, ideas, and a little inspiration. Made with ZeroPress.',
  indexing: true,
  menus: [
    { label: 'Journal', url: '/' },
    { label: 'About', url: '/about/' },
  ],
};
db.insert(options).values({ key: 'settings', value: defaultSettings }).onConflictDoNothing().run();
