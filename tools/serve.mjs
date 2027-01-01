// Serves this folder as it is online:  npm start  →  http://127.0.0.1:8490/seeker-art/

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

export function startSite(port = 0) {
	const server = createServer(async (req, res) => {
		try {
			const [, site, ...rest] = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).split('/');
			if (site !== 'seeker-art' || rest.some((p) => p.startsWith('.'))) throw new Error('not here');
			let file = join(here, ...rest);
			if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
			res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
			res.end(await readFile(file));
		} catch {
			res.writeHead(404).end('not found');
		}
	});
	return new Promise((done) => server.listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}/seeker-art/`, close: () => server.close() })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await startSite(8490)).url);
