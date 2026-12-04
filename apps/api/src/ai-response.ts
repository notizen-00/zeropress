export class GenerationError extends Error {
  constructor(
    public code: string,
    message: string,
    public validationPaths?: string[],
  ) {
    super(message);
  }
}

export function extractJson(raw: unknown): unknown {
  if (typeof raw !== 'string' || raw.length > 512000)
    throw new GenerationError(
      'invalid_json',
      'Provider output is empty or exceeds the response limit.',
    );
  const text = raw.replace(/^\uFEFF/, '').trim();
  const decode = (value: string): unknown => {
    let parsed = JSON.parse(value);
    for (let count = 0; typeof parsed === 'string' && count < 2; count++)
      parsed = JSON.parse(parsed);
    return parsed;
  };
  try {
    return decode(text);
  } catch {}
  let candidates = 0;
  for (let start = 0; start < text.length && candidates < 16; start++) {
    if (text[start] !== '{' && !(text[start] === '"' && ['{', '\\'].includes(text[start + 1])))
      continue;
    candidates++;
    const stack: string[] = [];
    let quoted = text[start] === '"',
      escaped = false;
    if (!quoted) stack.push('}');
    for (let end = start + 1; end < text.length; end++) {
      const char = text[end];
      if (quoted) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') {
          quoted = false;
          if (!stack.length) {
            try {
              return decode(text.slice(start, end + 1));
            } catch {
              break;
            }
          }
        }
      } else if (char === '"') quoted = true;
      else if (char === '{' || char === '[') stack.push(char === '{' ? '}' : ']');
      else if (char === '}' || char === ']') {
        if (stack.pop() !== char) break;
        if (!stack.length) {
          try {
            return decode(text.slice(start, end + 1));
          } catch {
            start = end;
            break;
          }
        }
      }
    }
    if (stack.length || quoted)
      throw new GenerationError(
        'truncated_output',
        'Provider returned an incomplete JSON document.',
      );
  }
  throw new GenerationError(
    'invalid_json',
    'Provider returned malformed JSON after automatic recovery.',
  );
}

export function datasetContext(dataset?: {
  id: string;
  name: string;
  columns: string[];
  rows: unknown[];
}) {
  if (!dataset) return null;
  const rows = dataset.rows as Record<string, unknown>[];
  const definitions = dataset.columns.map((name) => {
    const values = rows.map((row) => row[name]);
    const types = [
      ...new Set(
        values
          .filter((value) => value != null && value !== '')
          .map((value) =>
            typeof value === 'number'
              ? 'number'
              : typeof value === 'boolean'
                ? 'boolean'
                : 'string',
          ),
      ),
    ];
    return { name, types, optional: values.some((value) => value == null || value === '') };
  });
  const indices = [...new Set([0, Math.floor(rows.length / 2), rows.length - 1])].filter(
    (index) => index >= 0 && index < rows.length,
  );
  const samples: Record<string, unknown>[] = [];
  let remaining = 4000;
  for (const index of indices) {
    const sample: Record<string, unknown> = {};
    for (const column of dataset.columns) {
      const value =
        typeof rows[index][column] === 'string'
          ? String(rows[index][column]).slice(0, 160)
          : (rows[index][column] ?? null);
      if (JSON.stringify({ ...sample, [column]: value }).length <= Math.min(1300, remaining))
        sample[column] = value;
    }
    const size = JSON.stringify(sample).length;
    if (size <= remaining) {
      samples.push(sample);
      remaining -= size;
    }
  }
  return {
    id: dataset.id,
    name: dataset.name,
    rowCount: rows.length,
    columns: definitions,
    samples,
  };
}

export const wireSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'slug', 'excerpt', 'blocks'],
  properties: {
    title: { type: 'string' },
    slug: { type: 'string' },
    excerpt: { type: 'string' },
    blocks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'type', 'version', 'propsJson', 'childrenJson', 'bindingJson'],
        properties: {
          id: { type: 'string' },
          type: { type: 'string' },
          version: { type: 'integer', enum: [1] },
          propsJson: { type: 'string' },
          childrenJson: { type: 'string' },
          bindingJson: { type: 'string' },
        },
      },
    },
  },
};
export function decodeDefinition(value: any) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.blocks)) return value;
  let count = 0;
  const parsePart = (text: string) => {
    try {
      return JSON.parse(text);
    } catch {
      // CSS hex escapes sometimes arrive one JSON escaping layer short.
      try {
        return JSON.parse(text.replace(/\\(?!["\\/bfnrtu])/g, '\\\\'));
      } catch {
        throw new GenerationError(
          'invalid_props_json',
          'Invalid nested block JSON. Return ordinary props objects instead of JSON-encoded CSS strings.',
        );
      }
    }
  };
  const decode = (blocks: any[], depth = 0): any[] => {
    if (depth > 12 || count + blocks.length > 500)
      throw new GenerationError(
        'schema_validation',
        'Generated page exceeds its block tree limit.',
      );
    return blocks.map((block) => {
      count++;
      if (!block || typeof block !== 'object') return block;
      let result = block;
      if ('propsJson' in block) {
        const { propsJson, childrenJson, bindingJson, ...rest } = block;
        if ('props' in rest || 'children' in rest || 'binding' in rest)
          throw new GenerationError('schema_validation', 'Ambiguous block representation');
        result = {
          ...rest,
          props: parsePart(propsJson),
          ...(childrenJson && childrenJson !== '[]' ? { children: parsePart(childrenJson) } : {}),
          ...(bindingJson && bindingJson !== 'null' ? { binding: parsePart(bindingJson) } : {}),
        };
      }
      return Array.isArray(result.children)
        ? { ...result, children: decode(result.children, depth + 1) }
        : result;
    });
  };
  return { ...value, blocks: decode(value.blocks) };
}
