import { spawn, type ChildProcess } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { test } from '@playwright/test';
import { createServer } from 'node:http';
import { once } from 'node:events';
export function useTestServers(beforeWorker?: () => Promise<void>) {
  const children: ChildProcess[] = [];
  let output = '';
  const aiMock = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk.toString();
    }
    const prompt = JSON.parse(raw).messages?.[0]?.content || '';
    const data = prompt.includes('\nDataset: ')
      ? JSON.parse(prompt.split('\nDataset: ')[1].split('\n')[0])
      : null;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'A new creative chapter',
                slug: 'a-new-creative-chapter',
                excerpt: 'Built with a little help.',
                blocks: [
                  ...(data
                    ? [
                        {
                          id: 'catalogue',
                          type: 'core/card-grid',
                          version: 1,
                          props: {
                            source: { type: 'dataset', id: data.id },
                            fieldMapping: { title: data.columns[0].name },
                            responsive: { desktop: 3, tablet: 2, mobile: 1 },
                            limit: 12,
                          },
                        },
                      ]
                    : []),
                  {
                    id: 'hero',
                    type: prompt.includes('"editing":') ? 'core/paragraph' : 'Hero',
                    version: 1,
                    props: prompt.includes('"editing":')
                      ? { content: 'AI changed the selected paragraph' }
                      : {
                          title: 'Good things start here.',
                          description: 'A little space for your next big idea.',
                        },
                  },
                ],
              }),
            },
          },
        ],
        usage: { total_tokens: 100 },
      }),
    );
  });
  async function ready(url: string) {
    for (let i = 0; i < 300; i++) {
      try {
        if ((await fetch(url)).ok) return;
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Server did not start: ${url}\n${output}`);
  }
  test.beforeAll(async () => {
    mkdirSync('.data', { recursive: true });
    const dataDir = mkdtempSync(resolve('.data', 'e2e-'));
    aiMock.listen(4101, '127.0.0.1');
    await once(aiMock, 'listening');
    const env = {
      ...process.env,
      PORT: '4100',
      ADMIN_PORT: '5180',
      PUBLIC_PORT: '4180',
      ADMIN_ORIGIN: 'http://localhost:5180',
      PUBLIC_URL: 'http://localhost:4180',
      DATA_DIR: dataDir,
      LOG_LEVEL: 'error',
    };
    function launch(args: string[], cwd = resolve('.')) {
      const child = spawn(process.execPath, args, { cwd, env, stdio: 'pipe', windowsHide: true });
      child.stdout?.on('data', (c) => (output += c.toString()));
      child.stderr?.on('data', (c) => (output += c.toString()));
      children.push(child);
    }
    launch(['--import', 'tsx', 'apps/api/src/main.ts']);
    await ready('http://localhost:4100/api/auth/status');
    if (beforeWorker) await beforeWorker();
    launch(['--import', 'tsx', 'apps/api/src/worker.ts']);
    launch(['scripts/serve-public.mjs']);
    launch(
      [
        resolve('node_modules/vite/bin/vite.js'),
        '--host',
        '127.0.0.1',
        '--port',
        '5180',
        '--strictPort',
      ],
      resolve('apps/admin'),
    );
    await Promise.all([ready('http://localhost:5180'), ready('http://localhost:4180')]);
  });
  test.afterAll(async () => {
    await new Promise<void>((resolve) => aiMock.close(() => resolve()));
    await Promise.all(
      children.map(
        (child) =>
          new Promise<void>((resolve) => {
            if (child.exitCode !== null) {
              resolve();
              return;
            }
            child.once('exit', () => resolve());
            child.kill();
          }),
      ),
    );
  });
}
