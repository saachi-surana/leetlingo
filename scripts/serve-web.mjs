#!/usr/bin/env node
// Serve a web export (`npm run web:export`) with the two headers expo-sqlite
// needs. Usage: node scripts/serve-web.mjs [folder] [port]

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? 8091);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf' };

createServer((req, res) => {
  const wanted = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const inside = wanted === root || wanted.startsWith(root + path.sep);
  const file = inside && existsSync(wanted) && statSync(wanted).isFile() ? wanted : path.join(root, 'index.html');
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
    'Cross-Origin-Embedder-Policy': 'credentialless',
    'Cross-Origin-Opener-Policy': 'same-origin',
  });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
