import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Block } from '../packages/shared/src/index';
import { blockSchema } from '../packages/shared/src/index';
import {
  blocksToDocument,
  documentToBlocks,
  nodeText,
} from '../apps/admin/src/lib/editor-document';

test('pasted component copies receive distinct IDs while preserving their properties', () => {
  const block: Block = { id: 'original', type: 'Hero', version: 1, props: { title: 'A section' } };
  const result = documentToBlocks({
    type: 'doc',
    content: [
      { type: 'zeropressBlock', attrs: { block } },
      { type: 'zeropressBlock', attrs: { block } },
    ],
  });
  assert.equal(result[0].id, 'original');
  assert.notEqual(result[1].id, 'original');
  assert.deepEqual(result[0].props, result[1].props);
  assert.equal(block.id, 'original');
});

test('editing mixed content preserves every rich-text section, binding, ID and block order', () => {
  const input: Block[] = [
    {
      id: 'intro',
      type: 'RichText',
      version: 1,
      appearance:{scope:'zp-custom-1111111111111111',rules:[{selector:'> :not(style)',declarations:{color:'#285367'}}]},
      props: {
        doc: {
          type: 'doc',
          content: [
            {
              type: 'heading',
              attrs: { level: 2 },
              content: [{ type: 'text', text: 'Introduction' }],
            },
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Read more',
                  marks: [{ type: 'link', attrs: { href: '/about/' } }],
                },
              ],
            },
          ],
        },
      },
    },
    {
      id: 'data',
      type: 'DataTable',
      version: 1,
      props: { title: 'Prices' },
      binding: { datasetId: 'prices', limit: 12 },
    },
    {
      id: 'closing',
      type: 'RichText',
      version: 1,
      props: {
        doc: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Closing words' }],
            },
          ],
        },
      },
    },
    {
      id: 'faq',
      type: 'FAQ',
      version: 1,
      props: { items: [{ question: 'Delivery?', answer: 'Two days.' }] },
    },
  ];
  const original = structuredClone(input);
  const result = documentToBlocks(blocksToDocument(input));
  assert.deepEqual(result, original);
  assert.deepEqual(input, original);
  result.forEach((block) => assert.equal(blockSchema.safeParse(block).success, true));
});

test('inserting a component between text nodes produces unique block IDs without losing text', () => {
  const doc = blocksToDocument([
    {
      id: 'text',
      type: 'RichText',
      version: 1,
      props: {
        doc: {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
            { type: 'paragraph', content: [{ type: 'text', text: 'After' }] },
          ],
        },
      },
    },
  ]);
  doc.content!.splice(1, 0, {
    type: 'zeropressBlock',
    attrs: {
      block: {
        id: 'button',
        type: 'Button',
        version: 1,
        props: { label: 'Read', url: '/read/' },
      },
    },
  });
  const result = documentToBlocks(doc);
  assert.deepEqual(
    result.map((block) => block.type),
    ['RichText', 'Button', 'RichText'],
  );
  assert.equal(new Set(result.map((block) => block.id)).size, 3);
  assert.equal(nodeText(result[0].props.doc as any), 'Before');
  assert.equal(nodeText(result[2].props.doc as any), 'After');
  result.forEach((block) => assert.equal(blockSchema.safeParse(block).success, true));
});
