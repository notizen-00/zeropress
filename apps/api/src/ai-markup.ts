import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { markupPropsSchema } from '../../../packages/shared/src/markup';
import { GenerationError } from './ai-response';
export async function compileMarkup(value: unknown, dataset?: { id: string; columns: string[] }) {
  return new Promise<ReturnType<typeof markupPropsSchema.parse>>((accept, reject) => {
    const child = spawn(
      process.execPath,
      [
        '--max-old-space-size=192',
        '--permission',
        `--allow-fs-read=${resolve('node_modules')}`,
        `--allow-fs-read=${resolve('scripts/compile-ai-markup.mjs')}`,
        resolve('scripts/compile-ai-markup.mjs'),
      ],
      {
        env: { SystemRoot: process.env.SystemRoot },
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore'],
      },
    );
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new GenerationError('compilation', 'Markup compilation exceeded its resource limit'));
    }, 10000);
    child.stdin.on('error', () => {});
    child.stdout.on('data', (chunk) => {
      output += chunk;
      if (output.length > 300000) {
        child.kill();
      }
    });
    child.once('error', () => {
      clearTimeout(timer);
      reject(new GenerationError('compilation', 'Markup compiler could not start'));
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      try {
        const raw = JSON.parse(output);
        if (code !== 0)
          throw new GenerationError(
            'compilation',
            `Markup compilation failed: ${typeof raw.error === 'string' ? raw.error.slice(0, 300) : 'unsupported syntax'}. Use semantic HTML and approved row fields; no scripts or handlers.`,
            [
              `compiler.${
                String(raw.error || '')
                  .split(':')[0]
                  .replace(/[^a-z]/g, '')
                  .slice(0, 20) || 'syntax'
              }`,
            ],
          );
        const result = markupPropsSchema.safeParse(raw);
        if (!result.success)
          throw new GenerationError(
            'compilation',
            `Markup validation failed at ${result.error.issues
              .slice(0, 4)
              .map((issue) => issue.path.join('.'))
              .join(', ')}. Use scoped CSS with supported properties and no external resources.`,
            result.error.issues.slice(0, 4).map((issue) => `compiler.${issue.path.join('.')}`),
          );
        if (result.data.fields.some((field) => !dataset?.columns.includes(field)))
          throw new Error();
        accept(result.data);
      } catch (error) {
        reject(
          error instanceof GenerationError
            ? error
            : new GenerationError(
                'compilation',
                'Generated markup failed syntax or security validation after automatic repair.',
              ),
        );
      }
    });
    const parsed = typeof value === 'object' && value ? (value as Record<string, unknown>) : {};
    child.stdin.end(
      JSON.stringify({
        sourceCode: parsed.sourceCode ?? parsed.svelte ?? parsed.html,
        css: parsed.css || '',
        language: parsed.language || (parsed.html ? 'html' : 'svelte'),
        datasetId: dataset?.id,
        columns: dataset?.columns || [],
      }),
    );
  });
}
