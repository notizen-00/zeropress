import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  contentTypeSchema,
  fieldValuesSchema,
  publicFieldValues,
  contentPath,
  type Field,
} from '../packages/shared/src/index';

const definition = contentTypeSchema.parse({
  id: 'product',
  label: 'Products',
  singular: 'Product',
  slug: 'products',
  fields: [
    { key: 'price', label: 'Price', type: 'currency', required: true },
    { key: 'in_stock', label: 'In stock', type: 'boolean', required: true },
    { key: 'category', label: 'Category', type: 'select', options: ['Home', 'Office'] },
    { key: 'colors', label: 'Colors', type: 'multiselect', options: ['Green', 'Blue'] },
    { key: 'release_date', label: 'Release date', type: 'date' },
    { key: 'notes', label: 'Internal note', type: 'text', public: false },
    { key: 'details', label: 'Details', type: 'richtext' },
    {
      key: 'specs',
      label: 'Specifications',
      type: 'repeater',
      fields: [
        { key: 'name', label: 'Name', type: 'text', required: true },
        { key: 'secret', label: 'Private reference', type: 'text', public: false },
      ],
    },
    { key: 'related', label: 'Related article', type: 'relationship', relatedType: 'post' },
    { key: 'metadata', label: 'Metadata', type: 'json' },
  ],
});

test('custom fields validate required values, choices, dates, rich text and nested data', () => {
  const schema = fieldValuesSchema(definition.fields);
  const values = {
    price: { amount: 12000, currency: 'IDR' },
    in_stock: false,
    category: 'Home',
    colors: ['Green'],
    release_date: '2026-12-01',
    details: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Made thoughtfully.' }] }],
    },
    specs: [{ name: 'Finish', secret: 'PRIVATE' }],
    metadata: { material: 'paper' },
  };
  assert.ok(schema.safeParse(values).success);
  assert.equal(schema.parse({ ...values, metadata: null }).metadata, null);
  assert.equal(schema.safeParse({ ...values, category: 'Unknown' }).success, false);
  assert.equal(schema.safeParse({ ...values, colors: ['Blue', 'Blue'] }).success, false);
  assert.equal(schema.safeParse({ ...values, release_date: '2026-02-30' }).success, false);
  assert.equal(
    schema.safeParse({ ...values, price: { amount: '12000', currency: 'IDR' } }).success,
    false,
  );
  assert.equal(schema.safeParse({ ...values, specs: [{}] }).success, false);
  assert.equal(
    schema.safeParse({ ...values, details: { type: 'html', text: '<script>bad()</script>' } })
      .success,
    false,
  );
  assert.equal(
    fieldValuesSchema(definition.fields, false).safeParse({}).success,
    true,
    'Incomplete drafts can be saved',
  );
  assert.equal(schema.safeParse({}).success, false, 'Publication requires completed fields');
  assert.equal(schema.safeParse({ ...values, unknown: 'extra' }).success, false);
  assert.equal(
    contentTypeSchema.safeParse({
      ...definition,
      fields: [{ key: 'constructor', label: 'Unsafe', type: 'text' }],
    }).success,
    false,
  );
  assert.equal(
    contentTypeSchema.safeParse({
      ...definition,
      fields: [{ key: 'x', label: 'X', type: 'select', options: ['A', 'A'] }],
    }).success,
    false,
  );
  const publicValues = publicFieldValues(
    definition.fields,
    { ...values, notes: 'DO NOT PUBLISH', related: 'private-draft' },
    new Set(),
  );
  assert.equal(JSON.stringify(publicValues).includes('PRIVATE'), false);
  assert.equal('notes' in publicValues, false);
  assert.equal('related' in publicValues, false);
  assert.equal(
    contentPath({ type: 'product', slug: 'little-notebook' }, [definition]),
    '/products/little-notebook/',
  );
});

test('content type lifecycle keeps existing content safe and honors role access', async () => {
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'zeropress-types-'));
  const { db, users, contents, options, now, sqlite } = await import('../apps/api/src/db');
  const { saveContentType, getContentType, deleteContentType, listContentTypes } =
    await import('../apps/api/src/content-types');
  const { saveContent, listContent } = await import('../apps/api/src/content');
  const { makeSnapshot } = await import('../apps/api/src/publishing');
  const user = {
    id: 'admin',
    name: 'Admin',
    email: 'admin@example.test',
    role: 'administrator' as const,
    createdAt: now(),
  };
  db.insert(users)
    .values({ ...user, password: 'test-hash' })
    .run();
  const author = { ...user, id: 'author', email: 'author@example.test', role: 'author' as const };
  db.insert(users)
    .values({ ...author, password: 'test-hash' })
    .run();
  const product = saveContentType({ ...definition, roles: ['administrator', 'editor'] });
  assert.throws(
    () => saveContent(author, { type: 'product', title: 'No access', slug: 'no-access' }),
    /role/,
  );
  assert.equal(listContentTypes(author).length, 0);
  assert.throws(() => saveContentType({ ...definition, id: 'post' }), /Built-in/);
  assert.throws(
    () => saveContent(user, { type: 'post', title: 'Conflicting page', slug: 'products' }),
    /reserved/,
  );
  let item = saveContent(user, {
    type: 'product',
    title: 'A little notebook',
    slug: 'notebook',
    customFields: { notes: 'Keep this private' },
  });
  assert.throws(() => saveContent(user, { ...item, status: 'published' }, item.id), /price/);
  item = saveContent(
    user,
    {
      ...item,
      status: 'published',
      customFields: {
        price: { amount: 12000, currency: 'IDR' },
        in_stock: false,
        notes: 'Keep this private',
        specs: [{ name: 'Paper', secret: 'HIDDEN' }],
      },
    },
    item.id,
  );
  assert.equal(item.version, 2);
  assert.equal(makeSnapshot().content[0].customFields.notes, undefined);
  assert.equal(JSON.stringify(makeSnapshot()).includes('HIDDEN'), false);
  assert.throws(() => saveContentType({ ...product, fields: [] }, product.id), /incompatible/);
  assert.equal(getContentType(product.id)!.fields.length, definition.fields.length);
  assert.throws(() => saveContentType({ ...product, version: 0 }, product.id));
  assert.throws(() => deleteContentType(product.id), /including trash/);
  assert.throws(() => saveContent(user, { ...item, type: 'page' }, item.id), /cannot be changed/);
  const hidden = saveContentType({ ...product, public: false }, product.id);
  assert.equal(makeSnapshot().content.length, 0);
  assert.equal(listContent()[0].customFields.notes, 'Keep this private');
  const updated = saveContentType({ ...hidden, public: true, slug: 'shop' }, hidden.id);
  assert.equal(makeSnapshot().contentTypes[0].slug, 'shop');
  assert.equal(item.id, db.select().from(contents).get()!.id);
  sqlite.close();
});
