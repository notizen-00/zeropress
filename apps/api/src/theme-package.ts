import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { localTheme } from '../../../themes/local/catalog';
import { confinedPath } from './fs-path';
import { crc32, inflateRawSync, deflateRawSync, constants } from 'node:zlib';
import Ajv from 'ajv';
import { validateThemeCss } from './theme-css';
export { validateThemeCss } from './theme-css';
import sharp from 'sharp';
import {
  themeManifestSchema,
  themeManifestJsonSchema,
  themeConfigSchema,
  themeOverridesSchema,
  templateSchema,
  themePathSchema,
  engineVersion,
  mergeThemeConfig,
  validateThemeReferences,
  walkBlocks,
  type ThemeBundle,
  type ThemeTemplate,
} from '../../../packages/shared/src/theme';

const semver: {
  valid(value: string): string | null;
  validRange(value: string): string | null;
  satisfies(version: string, range: string): boolean;
} = require('semver');
const manifestValidator = new Ajv({ allErrors: true, strict: false }).compile(
  themeManifestJsonSchema,
);
const maxArchive = 10_000_000,
  maxExpanded = 20_000_000,
  maxFile = 2_000_000,
  maxFiles = 256;
export type ThemeFiles = Map<string, Buffer>;

export function readThemeZip(
  archive: Buffer,
  limits: {
    maxArchive: number;
    maxExpanded: number;
    maxFile: number;
    maxFiles: number;
    stripRoot: boolean;
    office?: boolean;
  } = { maxArchive, maxExpanded, maxFile, maxFiles, stripRoot: true },
): ThemeFiles {
  if (archive.length < 22 || archive.length > limits.maxArchive)
    throw new Error(`ZIP must be between 22 bytes and ${limits.maxArchive} bytes`);
  let end = -1;
  for (let offset = archive.length - 22; offset >= Math.max(0, archive.length - 65557); offset--) {
    if (
      archive.readUInt32LE(offset) === 0x06054b50 &&
      offset + 22 + archive.readUInt16LE(offset + 20) === archive.length
    ) {
      end = offset;
      break;
    }
  }
  if (end < 0) throw new Error('Invalid ZIP directory');
  const count = archive.readUInt16LE(end + 10),
    size = archive.readUInt32LE(end + 12),
    start = archive.readUInt32LE(end + 16);
  if (
    !count ||
    count > limits.maxFiles ||
    archive.readUInt16LE(end + 4) ||
    archive.readUInt16LE(end + 6) ||
    archive.readUInt16LE(end + 8) !== count ||
    start + size !== end
  )
    throw new Error(
      `ZIP must be a single-volume archive with at most ${limits.maxFiles} entries; ZIP64 is not supported`,
    );
  const files: ThemeFiles = new Map(),
    names = new Set<string>();
  let cursor = start,
    total = 0;
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > end || archive.readUInt32LE(cursor) !== 0x02014b50)
      throw new Error('Invalid ZIP entry');
    const flags = archive.readUInt16LE(cursor + 8),
      method = archive.readUInt16LE(cursor + 10),
      expectedCrc = archive.readUInt32LE(cursor + 16);
    const compressed = archive.readUInt32LE(cursor + 20),
      expanded = archive.readUInt32LE(cursor + 24);
    const nameLength = archive.readUInt16LE(cursor + 28),
      extraLength = archive.readUInt16LE(cursor + 30),
      commentLength = archive.readUInt16LE(cursor + 32),
      local = archive.readUInt32LE(cursor + 42);
    if (
      cursor + 46 + nameLength + extraLength + commentLength > end ||
      flags & 1 ||
      ![0, 8].includes(method)
    )
      throw new Error('Encrypted or unsupported ZIP entry');
    const name = archive.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    const directory = name.endsWith('/'),
      relativeName = directory ? name.slice(0, -1) : name;
    const mode = (archive.readUInt32LE(cursor + 38) >>> 16) & 0o170000;
    if (
      !(limits.office
        ? /^[a-zA-Z_\[][a-zA-Z0-9_.\[\]/-]*$/.test(relativeName) &&
          !relativeName.split('/').some((part) => !part || part === '.' || part === '..')
        : themePathSchema.safeParse(relativeName).success) ||
      (mode && mode !== 0o100000 && !(directory && mode === 0o040000))
    )
      throw new Error(`Unsafe archive path or special file: ${name}`);
    if (names.has(name.toLowerCase())) throw new Error(`Duplicate ZIP path: ${name}`);
    names.add(name.toLowerCase());
    total += expanded;
    if (
      expanded > limits.maxFile ||
      total > limits.maxExpanded ||
      (expanded > 100_000 && expanded > Math.max(1, compressed) * 100)
    )
      throw new Error('ZIP exceeds decompression size or ratio limits');
    if (
      local + 30 > start ||
      archive.readUInt32LE(local) !== 0x04034b50 ||
      archive.readUInt16LE(local + 8) !== method ||
      archive.readUInt16LE(local + 6) !== flags
    )
      throw new Error('Invalid ZIP local header');
    const localNameLength = archive.readUInt16LE(local + 26),
      localExtraLength = archive.readUInt16LE(local + 28),
      dataStart = local + 30 + localNameLength + localExtraLength;
    if (
      dataStart + compressed > start ||
      archive.subarray(local + 30, local + 30 + localNameLength).toString('utf8') !== name
    )
      throw new Error('ZIP entry has conflicting paths or bounds');
    if (!directory) {
      const payload = archive.subarray(dataStart, dataStart + compressed);
      let data: Buffer;
      try {
        data =
          method === 0
            ? Buffer.from(payload)
            : inflateRawSync(payload, {
                maxOutputLength: Math.max(1, Math.min(limits.maxFile, expanded)),
              });
      } catch {
        throw new Error(`Invalid ZIP compressed data: ${name}`);
      }
      if (data.length !== expanded || crc32(data) !== expectedCrc)
        throw new Error(`ZIP checksum mismatch: ${name}`);
      files.set(name, data);
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (cursor !== end) throw new Error('ZIP directory size mismatch');
  if (limits.stripRoot && !files.has('manifest.json')) {
    const roots = new Set([...files.keys()].map((name) => name.split('/')[0]));
    if (roots.size !== 1)
      throw new Error('Place manifest.json at the archive root or in one theme folder');
    const prefix = [...roots][0] + '/';
    return new Map([...files].map(([name, value]) => [name.slice(prefix.length), value]));
  }
  return files;
}
export function writeThemeZip(files: ThemeFiles): Buffer {
  const local: Buffer[] = [],
    central: Buffer[] = [];
  let offset = 0;
  for (const [path, data] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    let compressed = deflateRawSync(data);
    if (data.length > 100000 && data.length > Math.max(1, compressed.length) * 100)
      compressed = deflateRawSync(data, { strategy: constants.Z_HUFFMAN_ONLY });
    const method = compressed.length < data.length ? 8 : 0,
      payload = method === 8 ? compressed : data;
    const name = Buffer.from(path),
      header = Buffer.alloc(30),
      directory = Buffer.alloc(46),
      checksum = crc32(data);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(method, 8);
    header.writeUInt32LE(checksum, 14);
    header.writeUInt32LE(payload.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    directory.writeUInt32LE(0x02014b50);
    directory.writeUInt16LE(20, 4);
    directory.writeUInt16LE(20, 6);
    directory.writeUInt16LE(method, 10);
    directory.writeUInt32LE(checksum, 16);
    directory.writeUInt32LE(payload.length, 20);
    directory.writeUInt32LE(data.length, 24);
    directory.writeUInt16LE(name.length, 28);
    directory.writeUInt32LE(offset, 42);
    local.push(header, name, payload);
    central.push(directory, name);
    offset += header.length + name.length + payload.length;
  }
  const catalog = Buffer.concat(central),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(catalog.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, catalog, end]);
}
export function parseThemeJson(data: Buffer, path: string): any {
  if (data.length > 1_000_000) throw new Error(`${path} exceeds the 1 MB JSON limit`);
  const value = JSON.parse(data.toString('utf8'), (key, item) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('Unsafe JSON key');
    return item;
  });
  let nodes = 0;
  const visit = (item: any, depth: number) => {
    if (++nodes > 20000 || depth > 50)
      throw new Error(`${path} exceeds JSON nesting or size limits`);
    if (item && typeof item === 'object')
      for (const child of Object.values(item)) visit(child, depth + 1);
  };
  visit(value, 0);
  return value;
}
function normalizeTemplate(value: any, name: string, type: ThemeTemplate['type']): ThemeTemplate {
  let count = 0;
  const normalize = (blocks: any[], depth: number): any[] => {
    if (!Array.isArray(blocks) || depth > 12 || blocks.length > 100 || count + blocks.length > 500)
      throw new Error(`${name} exceeds block tree limits`);
    return blocks.map((block) => {
      count++;
      return {
        ...block,
        id: block.id || `${name}-${count}`,
        version: block.version ?? 1,
        ...(block.children ? { children: normalize(block.children, depth + 1) } : {}),
      };
    });
  };
  const template = templateSchema.parse({
    ...value,
    id: value.id || name,
    name: value.name || name,
    type,
    blocks: normalize(value.blocks, 0),
  });
  if (template.id !== name) throw new Error(`Template ID must match its filename: ${name}`);
  walkBlocks(template.blocks);
  return template;
}
export async function validateThemeFiles(
  files: ThemeFiles,
  options: {
    resolveParent?: (id: string, range: string) => { bundle: ThemeBundle; checksum: string };
  } = {},
): Promise<{ bundle: ThemeBundle; checksum: string }> {
  for (const required of ['manifest.json', 'theme.json'])
    if (!files.has(required)) throw new Error(`Missing required file: ${required}`);
  const raw = parseThemeJson(files.get('manifest.json')!, 'manifest.json');
  if (!manifestValidator(raw))
    throw new Error(
      `Invalid manifest: ${manifestValidator.errors?.map((e) => `${e.instancePath} ${e.message}`).join('; ')}`,
    );
  const manifest = themeManifestSchema.parse(raw);
  let parent: ReturnType<NonNullable<typeof options.resolveParent>> | undefined;
  if (manifest.parent) {
    if (!semver.validRange(manifest.parent.version))
      throw new Error('Invalid parent version range');
    if (!options.resolveParent)
      throw new Error('Child theme requires an installed parent or a local --parent package');
    parent = options.resolveParent(manifest.parent.id, manifest.parent.version);
    if (
      parent.bundle.manifest.id !== manifest.parent.id ||
      !semver.satisfies(parent.bundle.manifest.version, manifest.parent.version)
    )
      throw new Error('Parent version does not satisfy the child requirement');
    if (
      parent.bundle.manifest.id === manifest.id ||
      parent.bundle.lineage?.some((item) => item.id === manifest.id) ||
      (parent.bundle.lineage?.length || 0) >= 8
    )
      throw new Error('Circular or excessively deep theme inheritance');
  } else if (!files.has('templates/index.json'))
    throw new Error('Missing required file: templates/index.json');
  if (
    !semver.valid(manifest.version) ||
    !semver.validRange(manifest.requires.zeropress) ||
    !semver.satisfies(engineVersion, manifest.requires.zeropress)
  )
    throw new Error(
      `Theme requires an incompatible ZeroPress version: ${manifest.requires.zeropress}`,
    );
  const bundle: ThemeBundle = {
    manifest,
    config: parent
      ? mergeThemeConfig(
          parent.bundle.config,
          themeOverridesSchema.parse(parseThemeJson(files.get('theme.json')!, 'theme.json')),
        )
      : themeConfigSchema.parse(parseThemeJson(files.get('theme.json')!, 'theme.json')),
    templates: structuredClone(parent?.bundle.templates || {}),
    parts: structuredClone(parent?.bundle.parts || {}),
    patterns: structuredClone(parent?.bundle.patterns || {}),
    variations: structuredClone(parent?.bundle.variations || {}),
    assets: [...(parent?.bundle.assets || [])],
    css: parent?.bundle.css || '',
    locales: structuredClone(parent?.bundle.locales || {}),
    ...(parent
      ? {
          lineage: [
            {
              id: parent.bundle.manifest.id,
              version: parent.bundle.manifest.version,
              checksum: parent.checksum,
            },
            ...(parent.bundle.lineage || []),
          ],
          assetSources: Object.fromEntries(
            (parent.bundle.assets || []).map((path) => [
              path,
              parent!.bundle.assetSources?.[path] || {
                id: parent!.bundle.manifest.id,
                version: parent!.bundle.manifest.version,
                checksum: parent!.checksum,
              },
            ]),
          ),
        }
      : {}),
  };
  if (
    manifest.screenshot &&
    !files.has(manifest.screenshot) &&
    !parent?.bundle.assets?.includes(manifest.screenshot)
  )
    throw new Error('Manifest screenshot is missing');
  const checksum = createHash('sha256');
  for (const [path, data] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    if (!themePathSchema.safeParse(path).success) throw new Error(`Unsafe theme path: ${path}`);
    checksum.update(path).update('\0').update(data).update('\0');
    if (['manifest.json', 'theme.json', 'README.md', 'LICENSE'].includes(path)) continue;
    if (path === 'signature.json') {
      if (data.length > 4096) throw new Error('Invalid theme signature');
      parseThemeJson(data, path);
      continue;
    }
    const document = /^(templates|parts|patterns)\/([a-z0-9][a-z0-9-]{0,159})\.json$/.exec(path);
    if (document) {
      const kind = document[1] as 'templates' | 'parts' | 'patterns';
      bundle[kind][document[2]] = normalizeTemplate(
        parseThemeJson(data, path),
        document[2],
        kind === 'templates' ? 'template' : kind === 'parts' ? 'part' : 'pattern',
      );
      continue;
    }
    const variation = /^styles\/([a-z][a-z0-9-]{0,79})\.json$/.exec(path);
    if (variation) {
      bundle.variations[variation[1]] = themeOverridesSchema.parse(parseThemeJson(data, path));
      continue;
    }
    if (/^assets\/css\/[a-zA-Z0-9_-]+\.css$/.test(path)) {
      bundle.css += '\n' + validateThemeCss(data.toString('utf8'));
      continue;
    }
    const localePath = /^locales\/([a-z]{2,3}(?:-[a-z0-9]{2,8})*)\.json$/.exec(path);
    if (localePath) {
      const locale = parseThemeJson(data, path);
      if (
        !locale ||
        Array.isArray(locale) ||
        Object.keys(locale).length > 1000 ||
        Object.entries(locale).some(
          ([key, v]) =>
            !/^[a-zA-Z0-9_.-]{1,100}$/.test(key) || typeof v !== 'string' || v.length > 2000,
        )
      )
        throw new Error('Locale values must be text');
      bundle.locales![localePath[1]] = { ...bundle.locales![localePath[1]], ...locale };
      continue;
    }
    if (
      /^(?:assets\/images\/|screenshot\.)/.test(path) &&
      /\.(?:webp|png|jpe?g|avif)$/i.test(path)
    ) {
      const metadata = await sharp(data, { limitInputPixels: 40000000 }).metadata();
      if (
        !['webp', 'png', 'jpeg', 'heif'].includes(metadata.format || '') ||
        !metadata.width ||
        !metadata.height ||
        metadata.width > 20000 ||
        metadata.height > 20000
      )
        throw new Error(`Invalid raster asset: ${path}`);
      bundle.assets = [...new Set([...bundle.assets!, path])];
      if (bundle.assetSources) delete bundle.assetSources[path];
      continue;
    }
    if (
      /^assets\/fonts\/[a-zA-Z0-9_-]+\.woff2$/.test(path) &&
      data.subarray(0, 4).toString() === 'wOF2'
    ) {
      bundle.assets = [...new Set([...bundle.assets!, path])];
      if (bundle.assetSources) delete bundle.assetSources[path];
      continue;
    }
    throw new Error(
      `Unsupported file ${path}. Declarative themes cannot contain scripts, Svelte components, hooks, HTML, SVG or dependencies.`,
    );
  }
  validateThemeReferences(bundle);
  return { bundle, checksum: checksum.digest('hex') };
}
export function themeFiles(bundle: ThemeBundle): ThemeFiles {
  const files: ThemeFiles = new Map();
  const json = (path: string, value: unknown) =>
    files.set(path, Buffer.from(JSON.stringify(value, null, 2)));
  json('manifest.json', bundle.manifest);
  json('theme.json', bundle.config);
  for (const key of ['templates', 'parts', 'patterns'] as const)
    for (const [name, doc] of Object.entries(bundle[key])) json(`${key}/${name}.json`, doc);
  for (const [name, variation] of Object.entries(bundle.variations))
    json(`styles/${name}.json`, variation);
  for (const [name, locale] of Object.entries(bundle.locales || {}))
    json(`locales/${name}.json`, locale);
  if (bundle.css) files.set('assets/css/theme.css', Buffer.from(bundle.css));
  const local = localTheme(bundle.manifest);
  if (local) {
    const root = resolve('themes/local', local.id);
    const license = resolve(root, 'LICENSE');
    if (existsSync(license)) files.set('LICENSE', readFileSync(license));
    for (const path of bundle.assets || []) {
      files.set(path, readFileSync(confinedPath(root, themePathSchema.parse(path))));
    }
  }
  return files;
}
