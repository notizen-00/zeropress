import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  contentSchema,
  blockSchema,
  validRichText,
  slugify,
  canEdit,
  canPublish,
} from '../packages/shared/src/index';
import { parseCsv, parseDataset } from '../apps/api/src/dataset';
import ExcelJS from 'exceljs';

test('content contracts reject unsafe components, URLs, and invalid schedules', () => {
  const base = { title: 'A little idea', slug: 'a-little-idea' };
  assert.equal(contentSchema.parse(base).status, 'draft');
  assert.equal(
    blockSchema.safeParse({ id: 'data', type: 'DataTable', version: 1, props: {} }).success,
    false,
  );
  for (const slug of ['../../secret', 'UPPER', 'a/b', 'sitemap.xml'])
    assert.equal(contentSchema.safeParse({ ...base, slug }).success, false);
  assert.equal(contentSchema.safeParse({ ...base, status: 'scheduled' }).success, false);
  assert.equal(
    blockSchema.safeParse({
      id: '1',
      type: 'RawHTML',
      version: 1,
      props: { html: '<script>alert(1)</script>' },
    }).success,
    false,
  );
  for (const url of ['javascript:alert(1)', 'data:text/html,<script>', '//evil.example/'])
    assert.equal(
      blockSchema.safeParse({ id: '1', type: 'Button', version: 1, props: { label: 'Click', url } })
        .success,
      false,
    );
  assert.equal(
    blockSchema.safeParse({
      id: '1',
      type: 'Heading',
      version: 1,
      props: { text: 'Hello', level: 10 },
    }).success,
    false,
  );
  assert.equal(
    validRichText({
      type: 'doc',
      content: [
        {
          type: 'text',
          text: 'hi',
          marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
        },
      ],
    }),
    false,
  );
  assert.equal(
    validRichText({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'A good story', marks: [{ type: 'bold' }] }],
        },
      ],
    }),
    true,
  );
  assert.equal(slugify('Café, Stories & Ideas!'), 'cafe-stories-ideas');
});
test('roles enforce publication and object ownership', () => {
  assert.equal(canEdit({ id: 'alex', role: 'author' }, { authorId: 'sam' }), false);
  assert.equal(canEdit({ id: 'alex', role: 'editor' }, { authorId: 'sam' }), true);
  assert.equal(canEdit({ id: 'alex', role: 'contributor' }, { authorId: 'alex' }), true);
  assert.equal(canPublish({ role: 'contributor' }), false);
});
test('CSV handles BOM, quoted commas, CRLF, newlines, escaped quotes and rejects malformed rows', () => {
  assert.deepEqual(
    parseCsv('\uFEFFname,description\r\n"Cafe, A","First line\nSecond ""quoted"" line"\r\n'),
    [{ name: 'Cafe, A', description: 'First line\nSecond "quoted" line' }],
  );
  assert.throws(() => parseCsv('name,name\na,b'));
  assert.throws(() => parseCsv('name,description\n"unclosed,text'));
  assert.throws(() => parseCsv('name,description\none'));
});
test('dataset import reads JSON/CSV/XLSX, rejects executable and unsafe records', async () => {
  assert.equal(
    (await parseDataset(Buffer.from('[{"name":"A","price":120}]'), 'a.json')).columns.length,
    2,
  );
  assert.equal((await parseDataset(Buffer.from('name,price\nA,120'), 'a.csv')).rows.length, 1);
  for (const text of ['not json', '[]', '[1,2]', '[{"__proto__":"oops"}]'])
    await assert.rejects(parseDataset(Buffer.from(text), 'a.json'));
  await assert.rejects(parseDataset(Buffer.from('<script>'), 'a.html'));
  const workbook = new ExcelJS.Workbook(),
    sheet = workbook.addWorksheet('Products');
  sheet.addRow(['name', 'price']);
  sheet.addRow(['A', 120]);
  const result = await parseDataset(
    Buffer.from(await workbook.xlsx.writeBuffer()),
    'products.xlsx',
  );
  assert.deepEqual(result.rows, [{ name: 'A', price: '120' }]);
});
