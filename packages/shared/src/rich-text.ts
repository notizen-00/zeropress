import { z } from 'zod';

export const safeUrl = z
  .string()
  .max(2048)
  .refine(
    (v) =>
      v === '' ||
      /^https?:\/\//i.test(v) ||
      /^\/(?!\/)/.test(v) ||
      /^#[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/.test(v),
    'Use an http(s) URL, local path or section anchor',
  );
export function validRichText(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== 'object' || depth > 20) return false;
  const node = value as Record<string, any>;
  if (
    ![
      'doc',
      'text',
      'paragraph',
      'heading',
      'bulletList',
      'orderedList',
      'listItem',
      'blockquote',
      'codeBlock',
      'horizontalRule',
      'hardBreak',
      'image',
    ].includes(node.type)
  )
    return false;
  if (node.text !== undefined && (typeof node.text !== 'string' || node.text.length > 100000))
    return false;
  if (node.type === 'heading' && ![1, 2, 3, 4, 5, 6].includes(node.attrs?.level)) return false;
  if (
    node.type === 'image' &&
    (!safeUrl.safeParse(node.attrs?.src).success || typeof node.attrs?.alt !== 'string')
  )
    return false;
  if (
    node.marks &&
    (!Array.isArray(node.marks) ||
      node.marks.some(
        (m: any) =>
          !m ||
          typeof m !== 'object' ||
          !['bold', 'italic', 'strike', 'code', 'link', 'underline'].includes(m.type) ||
          (m.type === 'link' && !safeUrl.safeParse(m.attrs?.href).success),
      ))
  )
    return false;
  return (
    node.content === undefined ||
    (Array.isArray(node.content) &&
      node.content.length <= 5000 &&
      node.content.every((n: unknown) => validRichText(n, depth + 1)))
  );
}

