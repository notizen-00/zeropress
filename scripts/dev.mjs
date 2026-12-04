import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
const root = resolve(import.meta.dirname, '..');
if (existsSync(resolve(root, '.env'))) process.loadEnvFile(resolve(root, '.env'));
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill();
  setTimeout(() => process.exit(code), 500).unref();
}
function launch(name, args, cwd = root) {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
    windowsHide: true,
  });
  children.push(child);
  child.on('error', (error) => {
    console.error(`${name}: ${error.message}`);
    stop(1);
  });
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`${name} stopped.`);
      stop(code || 1);
    }
  });
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
process.on('exit', () => {
  for (const child of children) child.kill();
});
launch('API', ['--import', 'tsx', 'apps/api/src/main.ts']);
const apiPort = process.env.PORT || '4000',
  adminPort = process.env.ADMIN_PORT || '5173',
  publicPort = process.env.PUBLIC_PORT || '4173';
let ready = false;
for (let attempt = 0; attempt < 100 && !stopping; attempt++) {
  try {
    const response = await fetch(`http://127.0.0.1:${apiPort}/api/auth/status`);
    if (response.ok) {
      ready = true;
      break;
    }
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 100));
}
if (!ready) {
  console.error('The API did not start. Review its log above.');
  stop(1);
} else {
  launch('Worker', ['--import', 'tsx', 'apps/api/src/worker.ts']);
  launch(
    'Admin',
    [
      resolve(root, 'node_modules/vite/bin/vite.js'),
      '--host',
      '127.0.0.1',
      '--port',
      adminPort,
      '--strictPort',
    ],
    resolve(root, 'apps/admin'),
  );
  launch('Public', ['scripts/serve-public.mjs']);
  console.log(
    `\n  ZeroPress Admin  http://localhost:${adminPort}\n  Public website   http://localhost:${publicPort}\n  API reference    http://localhost:${apiPort}/api/docs\n`,
  );
}
