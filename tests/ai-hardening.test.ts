import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractJson, datasetContext, decodeDefinition } from '../apps/api/src/ai-response';
import { compileMarkup } from '../apps/api/src/ai-markup';
import { renderMarkup } from '../packages/shared/src/markup';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import ExcelJS from 'exceljs';
import { parseDataset } from '../apps/api/src/dataset';
import { safeUrl, themeUrlSchema } from '../packages/shared/src/index';
import { normalizeGeneratedBlock } from '../apps/api/src/ai-normalize';

test('JSON extraction preserves escaped code, braces in strings, fences, BOM and encoded envelopes', () => {
  assert.ok(safeUrl.safeParse('#about').success);
  assert.ok(themeUrlSchema.safeParse('#staff-list').success);
  assert.ok(!themeUrlSchema.safeParse('#bad<script>').success);
  assert.ok(!themeUrlSchema.safeParse('javascript:alert(1)').success);
  const page = {
    title: 'A page',
    slug: 'a-page',
    excerpt: '',
    blocks: [
      {
        type: 'core/custom',
        props: { sourceCode: '<p>{row.name}</p>\n', css: '.card { color: red; }' },
      },
    ],
  };
  for (const raw of [
    JSON.stringify(page),
    '\uFEFF ' + JSON.stringify(page),
    'Here is your page:\n```json\n' + JSON.stringify(page) + '\n```\nDone.',
    JSON.stringify(JSON.stringify(page)),
  ])
    assert.deepEqual(extractJson(raw), page);
  assert.throws(() => extractJson('```json\n{"title":"unfinished", "blocks":['));
  assert.throws(() => extractJson('no JSON returned'));
  const child = {
    id: 'child',
    type: 'core/paragraph',
    version: 1,
    propsJson: '{"content":"Nested text"}',
    childrenJson: '[]',
    bindingJson: 'null',
  };
  const decoded = decodeDefinition({
    blocks: [
      {
        id: 'group',
        type: 'core/group',
        version: 1,
        propsJson: '{}',
        childrenJson: JSON.stringify([child]),
        bindingJson: 'null',
      },
    ],
  });
  assert.deepEqual(decoded.blocks[0].children[0].props, { content: 'Nested text' });
});
test('dataset context is bounded and represents missing values and types across a large dataset', () => {
  const rows = Array.from({ length: 10000 }, (_, index) => ({
    name: `Person ${index}`,
    department: index % 2 ? 'Publishing' : null,
    age: index,
  }));
  const result = datasetContext({
    id: 'staff',
    name: 'Staff',
    columns: ['name', 'department', 'age'],
    rows,
  })!;
  assert.equal(result.rowCount, 10000);
  assert.equal(result.samples.length, 3);
  assert.ok(JSON.stringify(result.samples).length <= 4000);
  assert.deepEqual(result.columns.find((column) => column.name === 'age')?.types, ['number']);
  assert.equal(result.columns.find((column) => column.name === 'department')?.optional, true);
});

test('large XLSX imports supply schema and samples rather than hardcoded rows', async () => {
  const workbook = new ExcelJS.Workbook(),
    sheet = workbook.addWorksheet('Staff');
  sheet.addRow(['name', 'department']);
  for (let index = 0; index < 1000; index++)
    sheet.addRow([`Person ${index}`, index % 2 ? 'Publishing' : null]);
  const parsed = await parseDataset(Buffer.from(await workbook.xlsx.writeBuffer()), 'staff.xlsx');
  const context = datasetContext({ id: 'staff', name: 'Staff', ...parsed })!;
  assert.equal(context.rowCount, 1000);
  assert.ok(context.samples.length <= 3);
  assert.ok(JSON.stringify(context).length < 8000);
});

test('provider adapters recover formatting/truncation, negotiate tools/text, bound failures and keep diagnostics private', async () => {
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'zeropress-ai-hardening-'));
  const { runGeneration } = await import('../apps/api/src/ai-runner');
  const { sqlite } = await import('../apps/api/src/db');
  let mode = 'wrapped',
    calls = 0;
  const requests: any[] = [];
  const page = {
    title: 'Recovered page',
    slug: 'recovered-page',
    excerpt: '',
    blocks: [{ id: 'text', type: 'Paragraph', version: 1, props: { text: 'Recovered' } }],
  };
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    requests.push(body);
    calls++;
    if (mode === 'failure') {
      res.writeHead(401);
      res.end('SECRET-FROM-PROVIDER');
      return;
    }
    if (mode === 'transient' && calls === 1) {
      res.writeHead(503);
      res.end('Temporary failure');
      return;
    }
    if (mode === 'fallback' && (body.response_format || body.tools)) {
      res.writeHead(400);
      res.end('Unsupported');
      return;
    }
    let text =
      mode === 'broken' || (mode === 'retry' && calls === 1)
        ? 'invalid'
        : 'Explanation\n```json\n' + JSON.stringify(page) + '\n```';
    let result: any = {
      choices: [
        {
          finish_reason: mode === 'truncate' && calls === 1 ? 'length' : 'stop',
          message: { content: text },
        },
      ],
      usage: { total_tokens: 100 },
    };
    if (mode === 'claude')
      result = {
        content: [{ type: 'text', text: JSON.stringify(page) }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 20, output_tokens: 80 },
      };
    if (mode === 'codex')
      result = {
        status: 'completed',
        output: [
          { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(page) }] },
        ],
        usage: { total_tokens: 100 },
      };
    if (mode === 'tool')
      result = {
        content: [{ type: 'tool_use', name: 'zeropress_page', input: page }],
        stop_reason: 'tool_use',
        usage: { input_tokens: 20, output_tokens: 80 },
      };
    if (mode === 'custom')
      result.choices[0].message.content = JSON.stringify({
        ...page,
        blocks: [
          {
            id: 'custom',
            type: 'core/custom',
            version: 1,
            props: {
              language: 'html',
              sourceCode: '<section><h2>Custom layout</h2></section>',
              css: 'h2{color:var(--zp-color-primary)}',
            },
          },
        ],
      });
    if (mode === 'wire')
      result.choices[0].message.content = JSON.stringify({
        ...page,
        blocks: [
          {
            id: 'text',
            type: 'Paragraph',
            version: 1,
            propsJson: JSON.stringify({ text: 'Wire format' }),
            childrenJson: '[]',
            bindingJson: 'null',
          },
        ],
      });
    if (mode === 'normalized')
      result.choices[0].message.content = JSON.stringify({
        ...page,
        blocks: [
          {
            type: 'core/paragraph',
            binding: null,
            locked: false,
            style: { padding: 'lg', color: 'red' },
            props: {
              text: 'Recovered styling',
              level: 2,
              decorativeMetadata: 'ignored',
              fontSize: '18px',
              className: 'message',
              css: '.message:hover{transform:translateY(-2px);transition:transform 160ms ease}',
            },
          },
        ],
      });
    if (mode === 'repair-props')
      result.choices[0].message.content = JSON.stringify({
        ...page,
        blocks: [
          {
            id: 'heading',
            type: 'core/heading',
            version: 1,
            props: {
              content: 'Corrected heading',
              ...(calls === 1 ? { script: 'alert(1)' } : {}),
            },
          },
        ],
      });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const endpoint = `http://127.0.0.1:${(server.address() as any).port}/v1`;
  try {
    for (const scenario of [
      'wrapped',
      'retry',
      'transient',
      'truncate',
      'fallback',
      'claude',
      'codex',
      'tool',
      'custom',
      'wire',
      'normalized',
      'repair-props',
      'broken',
      'failure',
    ]) {
      mode = scenario;
      calls = 0;
      requests.length = 0;
      const events: any[] = [];
      const promise = runGeneration(
        {
          provider:
            scenario === 'claude' || scenario === 'tool'
              ? 'anthropic'
              : scenario === 'codex'
                ? 'codex'
                : 'compatible',
          model: 'test',
          endpoint,
          outputMode: scenario === 'tool' ? 'tools' : 'auto',
        },
        'PRIVATE-API-KEY',
        'Build a page',
        undefined,
        () => {},
        (event) => events.push(event),
      );
      if (['broken', 'failure'].includes(scenario)) await assert.rejects(promise);
      else {
        const generated = await promise;
        assert.equal(generated.title, page.title);
        if (scenario === 'normalized') {
          assert.equal(generated.blocks[0].props.content, 'Recovered styling');
          assert.equal(generated.blocks[0].props.level, undefined);
          assert.equal(generated.blocks[0].props.decorativeMetadata, undefined);
          assert.ok((generated.blocks[0] as any).appearance.rules.length);
          assert.ok(
            (generated.blocks[0] as any).appearance.rules.some(
              (rule: any) => rule.declarations['font-size'] === '18px',
            ),
          );
        }
      }
      assert.equal(
        calls,
        scenario === 'broken' || scenario === 'fallback'
          ? 3
          : ['retry', 'truncate', 'transient', 'repair-props'].includes(scenario)
            ? 2
            : 1,
        scenario + ': ' + JSON.stringify(events),
      );
      assert.ok(!JSON.stringify(events).includes('PRIVATE-API-KEY'));
      assert.ok(!JSON.stringify(events).includes('SECRET-FROM-PROVIDER'));
      if (scenario === 'codex') assert.ok(requests[0].input && requests[0].text.format.schema);
      if (scenario === 'claude') assert.ok(requests[0].output_config.format.schema);
      if (scenario === 'fallback') assert.equal(requests[2].response_format, undefined);
      if (scenario === 'repair-props') {
        assert.ok(requests[1].messages[0].content.includes('script'));
        assert.equal(requests[1].messages[2].role, 'assistant');
        assert.equal(events[0].validationPaths[0], 'blocks.0.props.');
      }
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    sqlite.close();
  }
});

test('hover cards support media queries, finite animations, SVG, inline CSS and field interpolation safely', async () => {
  const binding = {
    type: 'core/custom',
    binding: { source: { type: 'dataset', id: 'staff' } },
    props: { sourceCode: '<p tabindex="0">Safe</p>' },
  };
  await normalizeGeneratedBlock(binding, { id: 'staff', columns: ['name'] });
  assert.equal((binding as any).binding, undefined);
  assert.equal((binding.props as any).source.id, 'staff');
  const focusable = await compileMarkup(binding.props, { id: 'staff', columns: ['name'] });
  assert.match(renderMarkup(focusable), /tabindex="0"/);
  const wire = decodeDefinition({
    blocks: [
      {
        type: 'core/custom',
        propsJson: JSON.stringify({ css: '.card::after{content:"→"}' }).replace(
          '→',
          String.raw`\2192`,
        ),
        childrenJson: '[]',
        bindingJson: 'null',
      },
    ],
  });
  const recovered = await compileMarkup({
    sourceCode: '<p class="card">Safe</p>',
    css: wire.blocks[0].props.css,
  });
  assert.equal(recovered.rules[0].declarations.content, '"→"');
  await assert.rejects(
    compileMarkup({
      sourceCode: '<p>Safe</p>',
      css: String.raw`p{background:\75rl(https://example.test/track)}`,
    }),
  );
  const props = await compileMarkup(
    {
      sourceCode: `<section class="staff">{#each rows as person, index (person.name)}<article class="card" style="padding:24px;border-radius:16px"><h3>{person.name ?? 'Unnamed'}</h3><p>{person.count}</p>{#if person.link}<a href={person.link} aria-label="Profile {person.name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4 L20 20" fill="none" stroke="currentColor" /></svg></a>{/if}<img src={person.photo} alt="Portrait of {person.name}" width="320" height="240" /></article>{/each}</section>`,
      css: `.staff{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}.card{transition:transform 160ms ease,box-shadow 160ms ease;animation:enter 200ms ease both}.card:hover,.card:focus-within{transform:translateY(-3px);box-shadow:0 8px 24px rgb(0 0 0 / .12)}@media(max-width:600px){.staff{grid-template-columns:1fr}}@supports(display:grid){.staff{display:grid}}@keyframes enter{from{transform:translateY(4px)}to{transform:translateY(0)}}`,
    },
    { id: 'staff', columns: ['name', 'count', 'link', 'photo'] },
  );
  const html = renderMarkup(props, [
    { name: 'Name <unsafe>', count: 0, link: 'https://example.test/profile', photo: null },
    { name: 'Other', count: 1, link: 'javascript:alert(1)', photo: '/api/auth/me' },
  ]);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /@media\s*\(max-width:600px\)/);
  assert.match(html, new RegExp(`@keyframes ${props.scope}-enter`));
  assert.match(html, /aria-label="Profile Name &lt;unsafe&gt;"/);
  assert.match(html, /<p>0<\/p>/);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('href=""'));
  assert.match(html, /<svg/);
  for (const css of [
    '.card{background:url(https://example.test/track)}',
    '.card{position:fixed;inset:0}',
    '@import "https://example.test/x.css";',
    '.card{--payload:url(https://example.test/x)}',
    '.card{animation:spin 1s infinite}',
    '.card{color:red}</style><script>alert(1)</script>',
  ])
    await assert.rejects(compileMarkup({ sourceCode: '<p class="card">Safe</p>', css }));
});
test('Svelte markup compiles in a restricted child and binds future dataset rows without execution', async () => {
  const props = await compileMarkup(
    {
      language: 'svelte',
      sourceCode:
        '<section class="staff">{#each rows as person}<article><h3>{person.name}</h3>{#if person.link}<a href={person.link}>Profile</a>{/if}</article>{/each}</section>',
      css: '.staff { display:grid; gap:var(--zp-spacing-md); }',
    },
    { id: 'staff', columns: ['name', 'link'] },
  );
  const html = renderMarkup(props, [
    { name: '<script>bad()</script>', link: 'javascript:alert(1)' },
    { name: 'Another person', link: 'https://example.test/profile' },
  ]);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('Another person'));
  assert.ok(
    renderMarkup(
      props,
      Array.from({ length: 1000 }, (_, index) => ({ name: `Person ${index}` })),
    ).includes('Person 999'),
  );
  assert.doesNotMatch(html, /href="javascript:/i);
  for (const sourceCode of [
    '<script>import fs from "node:fs";</script><p>Unsafe</p>',
    '<p>{fetch("https://example.test")}</p>',
    '<img src="/uploads/x" onerror="alert(1)" />',
    '<svg><script>alert(1)</script></svg>',
    '{@html row.name}',
  ])
    await assert.rejects(compileMarkup({ sourceCode }));
  await assert.rejects(
    compileMarkup(
      { sourceCode: '{#each rows as row (fetch("https://example.test"))}<p>{row.name}</p>{/each}' },
      { id: 'staff', columns: ['name'] },
    ),
  );
  await assert.rejects(compileMarkup({ sourceCode: '<div></span>' }));
  await assert.rejects(
    compileMarkup({
      sourceCode: '<p>Text</p>',
      css: 'p{background:url(https://example.test/track)}',
    }),
  );
});
