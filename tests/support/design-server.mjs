import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const ROOT = process.cwd();
const DESIGN_DIR = path.join(ROOT, 'design');
const PORT = Number(process.env.DESIGN_PORT ?? 3100);
const HOST = '127.0.0.1';

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${HOST}:${PORT}`);
  const requested = decodeURIComponent(url.pathname);

  if (requested === '/favicon.ico') {
    response.writeHead(204);
    response.end();
    return;
  }

  const resolved = path.resolve(ROOT, `.${requested}`);
  if (!resolved.startsWith(DESIGN_DIR) || !existsSync(resolved) || !statSync(resolved).isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }

  response.writeHead(200, {
    'content-type':
      CONTENT_TYPES[path.extname(resolved).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(resolved).pipe(response);
});

server.listen(PORT, HOST, () => {
  console.log(`design mockup server: http://${HOST}:${PORT}/design/`);
});
