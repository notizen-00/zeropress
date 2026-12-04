import { createServer } from 'node:http';
import { readFile, stat, readdir, realpath } from 'node:fs/promises';
import { resolve, join, extname, sep, basename, dirname } from 'node:path';
const dataDir = resolve(process.env.DATA_DIR || '.data');
async function currentPointer() {
  try {
    const target = await realpath(join(dataDir, 'releases', 'current'));
    if (
      dirname(target) === (await realpath(join(dataDir, 'releases'))) &&
      /^[a-f0-9-]{36}$/.test(basename(target))
    )
      return { id: basename(target) };
  } catch {}
  return JSON.parse(await readFile(join(dataDir, 'current.json'), 'utf8'));
}
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405);
    res.end();
    return;
  }
  try {
    let release;
    try {
      release = await currentPointer();
    } catch {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>ZeroPress · A fresh start</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;background:#f0f5f1;color:#2e5140;font-family:system-ui;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:clamp(32px,5vw,64px);letter-spacing:-.06em;max-width:650px;line-height:1.1}p{color:#728f7b;line-height:1.8}</style><p>ZEROPRESS</p><h1>A little idea.<br>A world of possibility.</h1><p>Your website is ready for its first chapter.<br>Publish a release from your ZeroPress workspace.</p></html>',
      );
      return;
    }
    if (!/^[a-f0-9-]{36}$/.test(release.id)) throw new Error('Invalid release');
    const root = join(dataDir, 'releases', release.id),
      path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = resolve(root, `.${path}`);
    if (file !== root && !file.startsWith(root + sep)) throw new Error('Invalid path');
    let redirects = [];
    try {
      redirects = JSON.parse(await readFile(join(root, 'redirects.json'), 'utf8'));
    } catch {}
    const redirect = redirects.find((rule) => rule.from === path || rule.from === path + '/');
    if (redirect) {
      res.writeHead(redirect.status, { Location: redirect.to, 'Cache-Control': 'no-cache' });
      res.end();
      return;
    }
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    } catch (error) {
      if (!/^\/(?:_app\/immutable\/|theme-assets\/|uploads\/)/.test(path)) throw error;
      const retained = (await readdir(join(dataDir, 'releases'))).filter((id) =>
        /^[a-f0-9-]{36}$/.test(id),
      );
      let found = false;
      for (const id of retained) {
        const candidateRoot = join(dataDir, 'releases', id),
          candidate = resolve(candidateRoot, `.${path}`);
        if (!candidate.startsWith(candidateRoot + sep)) continue;
        try {
          if ((await stat(candidate)).isFile()) {
            file = candidate;
            found = true;
            break;
          }
        } catch {}
      }
      if (!found) throw error;
    }
    const buffer = await readFile(file);
    res.writeHead(path === '/404.html' || path.startsWith('/__zeropress-404/') ? 404 : 200, {
      'Content-Type': mime[extname(file)] || 'application/octet-stream',
      'Cache-Control': path.startsWith('/_app/immutable/')
        ? 'public,max-age=31536000,immutable'
        : 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : buffer);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    let page;
    try {
      const pointer = await currentPointer();
      if (/^[a-f0-9-]{36}$/.test(pointer.id))
        page = await readFile(join(dataDir, 'releases', pointer.id, '404.html'));
    } catch {}
    res.end(
      req.method === 'HEAD'
        ? undefined
        : page ||
            '<!doctype html><html><title>Page not found</title><body style="font:18px system-ui;padding:10vh 10vw;color:#365942"><h1>A little off the beaten path.</h1><p>This page could not be found.</p><a href="/">Back to the journal</a></body></html>',
    );
  }
});
server.listen(Number(process.env.PUBLIC_PORT || 4173), process.env.PUBLIC_HOST || '127.0.0.1', () =>
  console.log('ZeroPress public site: http://localhost:' + server.address().port),
);
process.on('SIGTERM', () => server.close());
process.on('SIGINT', () => server.close());
