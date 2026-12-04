import { z } from 'zod';
import { blockSchema, type Block } from './index';
import { coreBlockRegistry, validateBlockTree, type CoreBlock } from './theme';
export { renderBlockCss } from './markup';

const id = z.string().min(1).max(100).refine(v => !['__proto__', 'prototype', 'constructor'].includes(v));
const nodeSchema = z.object({
  block: blockSchema, children: z.array(id).max(100), label: z.string().max(100).optional(),
}).strict();
const schema = z.object({
  schemaVersion: z.literal(1), roots: z.array(id).max(200), nodes: z.record(id, nodeSchema),
}).strict();
export type BuilderDocument = z.infer<typeof schema>;
export type BuilderNode = BuilderDocument['nodes'][string];
export const isCore = (block: Block): block is CoreBlock => Object.hasOwn(coreBlockRegistry, block.type);
export const isContainer = (block: Block) => isCore(block) && 'container' in coreBlockRegistry[block.type];

export function fromBlocks(blocks: Block[]): BuilderDocument {
  const nodes: BuilderDocument['nodes'] = Object.create(null);
  function add(block: Block): string {
    if (Object.hasOwn(nodes, block.id)) throw new Error('Duplicate module ID');
    const flat = structuredClone(block);
    if (isCore(flat)) delete flat.children;
    nodes[block.id] = { block: flat, children: [] };
    nodes[block.id].children = isCore(block) ? (block.children || []).map(add) : [];
    return block.id;
  }
  return {schemaVersion: 1, roots: blocks.map(add), nodes};
}

export function toBlocks(doc: BuilderDocument): Block[] {
  const seen = new Set<string>();
  function visit(key: string, depth: number): Block {
    if (!Object.hasOwn(doc.nodes, key) || seen.has(key) || depth > 12 || seen.size >= 500)
      throw new Error('Invalid module reference, cycle or layout limit');
    seen.add(key);
    const {block, children} = doc.nodes[key];
    if (block.id !== key || (isCore(block) && block.children !== undefined) || (children.length && !isContainer(block)))
      throw new Error('Invalid module or parent');
    if (!children.length) return block;
    const list = children.map(child => visit(child, depth + 1));
    if (!list.every(isCore)) throw new Error('Classic content must stay at page level');
    return {...block, children:list} as CoreBlock;
  }
  const blocks = doc.roots.map(key => visit(key, 1));
  if (seen.size !== Object.keys(doc.nodes).length) throw new Error('Unreachable modules');
  return blocks;
}

export function parseBuilder(value: unknown, template = false): BuilderDocument {
  if (!value || typeof value !== 'object' || !('nodes' in value) || !value.nodes ||
      typeof value.nodes !== 'object' || Object.keys(value.nodes).length > 500) throw new Error('Invalid builder document');
  for (const entry of Object.values(value.nodes)) {
    if (entry?.block && ('children' in entry.block || (!template && entry.block.type==='core/post-content')))
      throw new Error('Use child IDs and page modules in builder documents');
  }
  const doc = schema.parse(value);
  validateBlockTree(toBlocks(doc).filter(isCore));
  return doc;
}

export function parentOf(doc: BuilderDocument, key: string) {
  return Object.keys(doc.nodes).find(id => doc.nodes[id].children.includes(key)) ?? null;
}
export function siblings(doc: BuilderDocument, parent: string | null) {
  return parent === null ? doc.roots : doc.nodes[parent].children;
}
export function copyBranch(doc: BuilderDocument, key: string): BuilderDocument {
  const included = new Set<string>();
  function collect(id: string) { included.add(id); doc.nodes[id].children.forEach(collect); }
  collect(key);
  return structuredClone({schemaVersion: 1, roots: [key], nodes: Object.fromEntries([...included].map(id => [id,doc.nodes[id]]))});
}
export function insertBranch(doc: BuilderDocument, branch: BuilderDocument, parent: string|null, index: number, template = false) {
  const source = parseBuilder(branch, template);
  const ids = new Map(Object.keys(source.nodes).map(key => [key,crypto.randomUUID()]));
  for (const [key, node] of Object.entries(source.nodes)) {
    const fresh = ids.get(key)!;
    const block = {...node.block, id:fresh};
    if (block.type === 'core/data-filter' && ids.has(block.props.targetBlockId))
      block.props = {...block.props, targetBlockId: ids.get(block.props.targetBlockId)};
    if (block.appearance) block.appearance = {...block.appearance, scope:'zp-custom-'+fresh.replaceAll('-','').slice(0,16)};
    doc.nodes[fresh] = {...node, block, children:node.children.map(child => ids.get(child)!)};
  }
  const added = source.roots.map(key=>ids.get(key)!);
  siblings(doc,parent).splice(index,0,...added);
  return added[0];
}
export function moveNode(doc:BuilderDocument, key:string, parent:string|null, index:number) {
  for(let ancestor=parent; ancestor!==null; ancestor=parentOf(doc,ancestor))
    if(ancestor===key) throw new Error('A module cannot contain itself');
  if(parent!==null && (!isContainer(doc.nodes[parent].block) || !isCore(doc.nodes[key].block)))
    throw new Error('Choose a compatible container');
  const old=siblings(doc,parentOf(doc,key)), target=siblings(doc,parent), start=old.indexOf(key);
  old.splice(start,1);
  target.splice(index - (target===old && start<index ? 1 : 0),0,key);
}

