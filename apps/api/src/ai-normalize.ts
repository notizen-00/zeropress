import { randomUUID } from 'node:crypto';
import { coreBlockRegistry, blockStyleSchema } from '../../../packages/shared/src/theme';
import { GenerationError } from './ai-response';
import { compileMarkup } from './ai-markup';

export async function normalizeGeneratedBlock(
  block: any,
  dataset?: { id: string; columns: string[] },
) {
  if (!block || typeof block !== 'object' || Array.isArray(block)) return block;
  block.id ||= randomUUID();
  block.version ??= 1;
  block.props ||= {};
  if (!block.props || typeof block.props !== 'object' || Array.isArray(block.props)) return block;
  if (block.locked === false) delete block.locked;
  if (block.synced === false) delete block.synced;
  if (block.binding == null) delete block.binding;
  if (block.children == null || block.children?.length === 0) delete block.children;
  if (block.style == null) delete block.style;
  if (block.type?.startsWith('core/')) {
    const shape = coreBlockRegistry[block.type as keyof typeof coreBlockRegistry]?.props.shape;
    if (shape && block.type !== 'core/custom') {
      if (propsObject(block.props.style) && !Object.hasOwn(shape, 'style')) {
        block.style = { ...block.props.style, ...block.style };
        delete block.props.style;
      }
      for (const name of Object.keys(blockStyleSchema.shape)) {
        if (Object.hasOwn(block.props, name) && !Object.hasOwn(shape, name)) {
          block.style = { ...block.style, [name]: block.props[name] };
          delete block.props[name];
        }
      }
    }
    if (
      block.binding &&
      ['core/card-grid', 'core/data-grid', 'core/data-table', 'core/chart', 'core/custom'].includes(
        block.type,
      )
    ) {
      block.props.source ||= block.binding.source || {
        type: 'dataset',
        id: block.binding.datasetId,
      };
      block.props.limit ??= block.binding.limit;
      delete block.binding;
    }
    let css = block.css ?? block.props.css;
    if (block.style && !blockStyleSchema.safeParse(block.style).success) {
      const tokens: Record<string, unknown> = {},
        declarations: string[] = [];
      for (const [key, value] of Object.entries(block.style)) {
        if (blockStyleSchema.safeParse({ [key]: value }).success) tokens[key] = value;
        else
          declarations.push(
            `${key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())}:${value}`,
          );
      }
      css = `${typeof css === 'string' ? css : ''}\n.zp-node{${declarations.join(';')}}`;
      block.style = tokens;
    }
    if (block.type === 'core/custom') {
      if (css !== undefined) block.props.css = css;
      delete block.css;
    } else if (typeof css === 'string' && css.trim()) {
      const compiled = await compileMarkup({ language: 'html', sourceCode: '<div></div>', css });
      block.appearance = {
        scope: compiled.scope,
        rules: compiled.rules,
        ...(compiled.keyframes ? { keyframes: compiled.keyframes } : {}),
      };
      delete block.css;
      delete block.props.css;
    } else if (css === '') {
      delete block.css;
      delete block.props.css;
    }
    if (block.props.className && !block.className) {
      block.className = block.props.className;
      delete block.props.className;
    }
    if (block.class && !block.className) {
      block.className = block.class;
      delete block.class;
    }
    const props = block.props;
    if (
      ['core/heading', 'core/paragraph'].includes(block.type) &&
      props.content == null &&
      typeof props.text === 'string'
    ) {
      props.content = props.text;
      delete props.text;
    }
    if (
      ['core/button', 'core/hero', 'core/cta'].includes(block.type) &&
      props.href == null &&
      typeof props.url === 'string'
    ) {
      props.href = props.url;
      delete props.url;
    }
    if (block.type === 'core/image' && props.alt == null) props.alt = '';
    if (
      props.fieldMapping &&
      typeof props.fieldMapping === 'object' &&
      !Array.isArray(props.fieldMapping)
    ) {
      for (const [alias, name] of Object.entries({
        name: 'title',
        subtitle: 'description',
        photo: 'image',
        imageUrl: 'image',
        link: 'href',
        url: 'href',
      })) {
        if (props.fieldMapping[alias] && !props.fieldMapping[name]) {
          props.fieldMapping[name] = props.fieldMapping[alias];
          delete props.fieldMapping[alias];
        }
      }
    }
    if (
      dataset &&
      ['core/card-grid', 'core/data-grid', 'core/data-table', 'core/chart'].includes(block.type) &&
      !props.source
    )
      props.source = { type: 'dataset', id: dataset.id };
    if (!Object.hasOwn(coreBlockRegistry, block.type))
      throw new GenerationError(
        'schema_validation',
        'Unknown core block type. Use the registered core/* type names.',
      );
    const contract = coreBlockRegistry[block.type as keyof typeof coreBlockRegistry].props;
    const protectedProps = new Set([
      'source',
      'datasetId',
      'dataset',
      'binding',
      'fieldMapping',
      'columns',
      'fields',
      'rows',
      'data',
      'items',
      'href',
      'url',
      'src',
      'poster',
      'sourceCode',
      'html',
      'svelte',
      'script',
      'scripts',
      'js',
      'javascript',
      'code',
      'imports',
    ]);
    for (const name of Object.keys(props)) {
      if (!Object.hasOwn(contract.shape, name) && !protectedProps.has(name) && !/^on/i.test(name))
        delete props[name];
    }
  }
  for (const property of ['url', 'href', 'src', 'poster']) {
    if (
      Object.hasOwn(block.props, property) &&
      (block.props[property] == null ||
        ['#', 'undefined', 'null', 'N/A'].includes(block.props[property]))
    )
      block.props[property] = '';
  }
  return block;
}
function propsObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
