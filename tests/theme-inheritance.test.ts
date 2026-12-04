import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builtinThemes } from '../themes';
import { themeFiles, validateThemeFiles } from '../apps/api/src/theme-package';
import { assertDocumentLocks, newCoreBlock } from '../packages/shared/src/theme';

test('locked documents and nested blocks require a separate unlock before mutations', () => {
  const doc = structuredClone(builtinThemes[0].templates.index);
  doc.locked = true;
  const changed = structuredClone(doc);
  changed.name = 'Different';
  assert.throws(() => assertDocumentLocks(doc, changed), /Unlock/);
  assert.doesNotThrow(() => assertDocumentLocks(doc, { ...doc, locked: false }));
  assert.throws(() => assertDocumentLocks(doc, { ...doc, locked: false }, false), /Unlock/);
  doc.locked = false;
  doc.blocks = [newCoreBlock('core/group', 'group')];
  doc.blocks[0].children = [{ ...newCoreBlock('core/paragraph', 'locked-text'), locked: true }];
  const nested = structuredClone(doc);
  nested.blocks[0].children![0].props.content = 'Altered';
  assert.throws(() => assertDocumentLocks(doc, nested), /Unlock block/);
  assert.throws(() => assertDocumentLocks(doc, { ...doc, blocks: [] }), /Unlock block/);
  nested.blocks[0].children![0] = { ...doc.blocks[0].children![0], locked: false };
  assert.doesNotThrow(() => assertDocumentLocks(doc, nested));
});

test('child packages inherit immutable parent documents, styles and asset ownership', async () => {
  const source = structuredClone(builtinThemes[0]);
  source.assets = ['assets/fonts/editor.woff2'];
  const parent = await validateThemeFiles(themeFiles(source));
  parent.bundle.assets = source.assets;
  const manifest = {
    ...source.manifest,
    id: 'child-journal',
    name: 'Child journal',
    parent: { id: source.manifest.id, version: '^1.0.0' },
  };
  const files = new Map([
    ['manifest.json', Buffer.from(JSON.stringify(manifest))],
    ['theme.json', Buffer.from(JSON.stringify({ settings: { colors: { primary: '#123456' } } }))],
  ]);
  await assert.rejects(validateThemeFiles(files), /parent/);
  const child = await validateThemeFiles(files, { resolveParent: () => parent });
  assert.equal(child.bundle.config.settings.colors.primary, '#123456');
  assert.deepEqual(child.bundle.templates.index, parent.bundle.templates.index);
  assert.deepEqual(child.bundle.lineage, [
    { id: source.manifest.id, version: source.manifest.version, checksum: parent.checksum },
  ]);
  assert.deepEqual(
    child.bundle.assetSources?.['assets/fonts/editor.woff2'],
    child.bundle.lineage![0],
  );
  child.bundle.templates.index.name = 'Local edit';
  assert.notEqual(parent.bundle.templates.index.name, 'Local edit');
  files.set('assets/fonts/editor.woff2', Buffer.from('wOF2child'));
  const shadow = await validateThemeFiles(files, { resolveParent: () => parent });
  assert.equal(shadow.bundle.assetSources?.['assets/fonts/editor.woff2'], undefined);
  assert.equal(shadow.bundle.assets?.filter((path) => path.endsWith('editor.woff2')).length, 1);
  await assert.rejects(
    validateThemeFiles(files, {
      resolveParent: () => ({
        ...parent,
        bundle: {
          ...parent.bundle,
          lineage: [{ id: manifest.id, version: '1.0.0', checksum: 'x' }],
        },
      }),
    }),
    /Circular/,
  );
  await assert.rejects(
    validateThemeFiles(files, {
      resolveParent: () => ({
        ...parent,
        bundle: { ...parent.bundle, manifest: { ...parent.bundle.manifest, version: '2.0.0' } },
      }),
    }),
    /satisfy/,
  );
});
