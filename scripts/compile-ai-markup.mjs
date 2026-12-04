import { parse, compile } from 'svelte/compiler';
import postcss from 'postcss';
import { createHash } from 'node:crypto';
let input = '';
let stage = 'input';
const decodeCss = (css) =>
  css.replace(/\\([0-9a-f]{1,6})(?:\r\n|[ \n\r\t\f])?|\\([^\n\r\f0-9a-f])/gi, (_, hex, literal) =>
    hex ? String.fromCodePoint(Math.min(parseInt(hex, 16) || 0xfffd, 0x10ffff)) : literal,
  );
for await (const chunk of process.stdin) {
  input += chunk;
  if (input.length > 160000) throw new Error('Source limit exceeded');
}
try {
  const { sourceCode, css = '', language = 'svelte', datasetId, columns = [] } = JSON.parse(input);
  if (
    typeof sourceCode !== 'string' ||
    sourceCode.length > 100000 ||
    typeof css !== 'string' ||
    css.length > 50000
  )
    throw new Error('Source limit exceeded');
  stage = 'syntax';
  const ast = parse(sourceCode);
  if (ast.instance || ast.module)
    throw new Error('Script and imports are not allowed in generated markup');
  const fields = new Set();
  const inlineRules = [];
  let count = 0;
  const field = (expression, alias) => {
    if (expression?.type === 'ChainExpression') expression = expression.expression;
    const name =
      expression?.computed && expression.property?.type === 'Literal'
        ? expression.property.value
        : expression?.property?.name;
    if (
      expression?.type !== 'MemberExpression' ||
      (expression.computed && expression.property.type !== 'Literal') ||
      expression.object.type !== 'Identifier' ||
      expression.object.name !== alias ||
      !columns.includes(name)
    )
      throw new Error('Only approved row fields are allowed in expressions');
    fields.add(name);
    return name;
  };
  const valueOf = (expression, alias) => {
    if (expression?.type === 'Literal' && ['string', 'number'].includes(typeof expression.value))
      return String(expression.value);
    if (
      expression?.type === 'LogicalExpression' &&
      ['||', '??'].includes(expression.operator) &&
      expression.right.type === 'Literal' &&
      typeof expression.right.value === 'string'
    )
      return { field: field(expression.left, alias), fallback: expression.right.value };
    return { field: field(expression, alias) };
  };
  const visit = (nodes, alias, depth = 0) =>
    nodes.flatMap((node) => {
      if (++count > 500 || depth > 12) throw new Error('Markup tree limit exceeded');
      if (node.type === 'Comment') return [];
      if (node.type === 'Text') return [{ kind: 'text', value: node.data }];
      if (node.type === 'MustacheTag')
        return [{ kind: 'text', value: valueOf(node.expression, alias) }];
      if (node.type === 'EachBlock') {
        if (
          alias ||
          !datasetId ||
          node.expression.type !== 'Identifier' ||
          !['rows', 'data', 'staff'].includes(node.expression.name) ||
          node.context?.type !== 'Identifier' ||
          node.else
        )
          throw new Error('Use one dataset loop: {#each rows as row}');
        if (node.key && !(node.key.type === 'Identifier' && node.key.name === node.index)) {
          const existing = new Set(fields),
            name = field(node.key, node.context.name);
          if (!existing.has(name)) fields.delete(name);
        }
        return [{ kind: 'each', children: visit(node.children, node.context.name, depth + 1) }];
      }
      if (node.type === 'IfBlock')
        return [
          {
            kind: 'if',
            field: field(node.expression, alias),
            children: visit(node.children, alias, depth + 1),
            otherwise: visit(node.else?.children || [], alias, depth + 1),
          },
        ];
      if (node.type !== 'Element') throw new Error('Unsupported executable Svelte syntax');
      const attributes = {};
      for (const attribute of node.attributes) {
        if (
          attribute.type !== 'Attribute' ||
          !Array.isArray(attribute.value) ||
          !attribute.value.length
        )
          throw new Error('Only literal or row-field HTML attributes are allowed');
        const values = attribute.value.map((value) =>
          value.type === 'Text' ? value.data : valueOf(value.expression, alias),
        );
        attributes[attribute.name] = values.length === 1 ? values[0] : { parts: values };
      }
      if (attributes.style) {
        if (typeof attributes.style !== 'string') throw new Error('Inline CSS must be static');
        const className = `zp-inline-${inlineRules.length}`;
        const declarations = {};
        const inline = postcss.parse(`x{${decodeCss(attributes.style)}}`);
        if (
          inline.nodes.length !== 1 ||
          inline.first.type !== 'rule' ||
          inline.first.nodes.some((node) => node.type !== 'decl')
        )
          throw new Error('Invalid inline CSS');
        inline.first.walkDecls(
          (declaration) => (declarations[declaration.prop] = declaration.value),
        );
        inlineRules.push({ selector: `.${className}`, declarations });
        const existing = attributes.class || '';
        attributes.class =
          typeof existing === 'string'
            ? `${existing} ${className}`
            : { parts: [...('parts' in existing ? existing.parts : [existing]), ` ${className}`] };
        delete attributes.style;
      }
      return [
        {
          kind: 'element',
          tag: node.name,
          attributes,
          children: visit(node.children, alias, depth + 1),
        },
      ];
    });
  stage = 'markup';
  const nodes = visit(ast.html.children, undefined);
  const rules = [...inlineRules];
  const keyframes = [];
  stage = 'css';
  const sheet = postcss.parse(decodeCss((ast.css?.content.styles || '') + '\n' + css));
  sheet.walkAtRules((rule) => {
    if (!['media', 'supports', 'keyframes'].includes(rule.name))
      throw new Error('Only media, supports and keyframes CSS rules are allowed');
    if (rule.name === 'keyframes') {
      if (rule.parent.type !== 'root') throw new Error('Keep keyframes at the stylesheet root');
      const steps = [];
      for (const step of rule.nodes || []) {
        if (step.type !== 'rule' || step.nodes.some((node) => node.type !== 'decl'))
          throw new Error('Invalid keyframe step');
        steps.push({
          selector: step.selector,
          declarations: Object.fromEntries(step.nodes.map((decl) => [decl.prop, decl.value])),
        });
      }
      keyframes.push({ name: rule.params, steps });
    }
  });
  sheet.walkRules((rule) => {
    if (rule.parent.type === 'atrule' && rule.parent.name === 'keyframes') return;
    const declarations = {};
    if (rule.nodes.some((node) => !['decl', 'comment'].includes(node.type)))
      throw new Error('Use flat selectors inside media queries');
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] =
        declaration.value + (declaration.important ? ' !important' : '');
    });
    const conditions = [];
    for (let parent = rule.parent; parent.type !== 'root'; parent = parent.parent) {
      if (parent.type !== 'atrule' || !['media', 'supports'].includes(parent.name))
        throw new Error('Unsupported CSS nesting');
      conditions.unshift({ type: parent.name, query: parent.params });
    }
    rules.push({
      selector: rule.selector,
      declarations,
      ...(conditions.length ? { conditions } : {}),
    });
  });
  stage = 'svelte';
  compile(sourceCode, { generate: 'server', filename: 'generated.svelte' });
  process.stdout.write(
    JSON.stringify({
      language,
      sourceCode,
      css,
      scope:
        'zp-custom-' +
        createHash('sha256')
          .update(sourceCode + css)
          .digest('hex')
          .slice(0, 16),
      ...(datasetId && fields.size ? { source: { type: 'dataset', id: datasetId } } : {}),
      fields: [...fields],
      limit: 1000,
      nodes,
      rules,
      ...(keyframes.length ? { keyframes } : {}),
    }),
  );
} catch (error) {
  process.stdout.write(
    JSON.stringify({
      error:
        `${stage}: ${error.constructor === Error ? error.message : typeof error.code === 'string' && /^[a-z_]+$/.test(error.code) ? error.code : 'Invalid syntax'}`.slice(
          0,
          300,
        ),
    }),
  );
  process.exitCode = 1;
}
