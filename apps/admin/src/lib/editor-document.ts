import type { JSONContent } from '@tiptap/core';
import type { Block } from '@zeropress/shared';
import { walkBlocks, cloneBlockTree, type CoreBlock } from '@zeropress/shared/theme';

export function blocksToDocument(blocks: Block[]): JSONContent {
  const content = blocks.flatMap((block): JSONContent[] => {
    if (block.type !== 'RichText')
      return [{ type: 'zeropressBlock', attrs: { block: structuredClone(block) } }];
    const nodes = (block.props.doc as JSONContent).content || [];
    return (nodes.length ? nodes : [{ type: 'paragraph' }]).map((node) => ({
      ...structuredClone(node),
      attrs: { ...node.attrs, sourceId: block.id, ...(block.appearance && {sourceAppearance:block.appearance}) },
    }));
  });
  return {
    type: 'doc',
    content: content.length ? content : [{ type: 'paragraph' }],
  };
}

export function documentToBlocks(doc: JSONContent): Block[] {
  const blocks: Block[] = [];
  const usedIds = new Set<string>();
  let rich: Block | undefined;
  for (const original of doc.content || []) {
    if (original.type === 'zeropressBlock') {
      let block = structuredClone(original.attrs?.block) as Block;
      if (block) {
        if (block.type.startsWith('core/')) {
          if (walkBlocks([block as CoreBlock]).some((node) => usedIds.has(node.id)))
            block = cloneBlockTree([block as CoreBlock])[0];
          for (const node of walkBlocks([block as CoreBlock])) usedIds.add(node.id);
        } else if (usedIds.has(block.id)) {
          block.id = crypto.randomUUID();
          if (block.appearance) block.appearance.scope='zp-custom-'+block.id.replaceAll('-','').slice(0,16);
        }
        blocks.push(block);
        usedIds.add(block.id);
      }
      rich = undefined;
      continue;
    }
    const node = structuredClone(original);
    const sourceId = node.attrs?.sourceId as string | undefined;
    const appearance = node.attrs?.sourceAppearance as Block['appearance'];
    if (node.attrs) {
      delete node.attrs.sourceId;
      delete node.attrs.sourceAppearance;
      if (!Object.keys(node.attrs).length) delete node.attrs;
    }
    if (!rich || (sourceId && rich.id !== sourceId)) {
      const id = sourceId && !usedIds.has(sourceId) ? sourceId : crypto.randomUUID();
      rich = {
        id,
        type: 'RichText',
        version: 1,
        ...(appearance && {appearance:id===sourceId?appearance:{...appearance,scope:'zp-custom-'+id.replaceAll('-','').slice(0,16)}}),
        props: { doc: { type: 'doc', content: [] } },
      };
      usedIds.add(id);
      blocks.push(rich);
    }
    (rich.props.doc as JSONContent).content!.push(node);
  }
  return blocks;
}

export function nodeText(node: JSONContent): string {
  if (node.text) return node.text;
  return (node.content || []).map(nodeText).join(node.type === 'doc' ? ' ' : '');
}
