import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';

const root = resolve('dist');
const mount = '/the-trauma-floor/';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg' };

createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1:3337').pathname;
  const file = resolve(root, path.slice(mount.length) || 'index.html');
  if (!path.startsWith(mount) || !file.startsWith(root + sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    if (!(await stat(file)).isFile()) throw new Error('Not a file');
    response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
}).listen(3337, '127.0.0.1');
