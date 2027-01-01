// Reads votes from /rate/, as they were copied:
//   node tools/votes.mjs votes.txt [folder for sheets]
// Counts what was liked, alone and in pairs, and draws all of them on sheets, yes and no apart.

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readArt } from '../js/art.js';
import { WHY, readVotes, tally, tasteMark, traitsOf } from '../js/votes.js';
import { startSite } from './serve.mjs';

const [file, folder] = process.argv.slice(2);
if (!file) throw new Error('node tools/votes.mjs votes.txt [folder]');
const { mark, votes } = readVotes(readFileSync(file, 'utf8'));
if (mark !== tasteMark()) console.log(`! These are votes on taste ${mark}, and this is ${tasteMark()}: the codes may be other pictures now. Check out the commit they were made with.\n`);
const liked = votes.filter((v) => v.yes);
console.log(`${votes.length} votes, ${liked.length} yes (${Math.round((100 * liked.length) / (votes.length || 1))}%)\n`);

const row = (t) => `  ${String(t.yes).padStart(3)} of ${String(t.all).padEnd(4)}${`${t.lift > 0 ? '+' : ''}${Math.round(t.lift * 100)}`.padStart(4)}  ${t.name}`;
const byKind = {};
for (const t of tally(votes)) (byKind[t.kind] ||= []).push(t);
for (const [kind, list] of Object.entries(byKind)) console.log(`${kind}\n${list.map(row).join('\n')}\n`);

// Two things at once, where they come together often enough to say something.
const PAIRS = [['style', 'ground'], ['style', 'scheme'], ['style', 'layout'], ['style', 'effect'], ['model', 'style'], ['layout', 'surface'], ['ground', 'scheme']];
const usual = liked.length / (votes.length || 1);
const pairs = new Map();
for (const v of votes) {
	const t = traitsOf(readArt(v.code));
	for (const [a, b] of PAIRS) for (const x of t[a]) for (const y of t[b]) {
		const name = `${x} + ${y}`;
		const p = pairs.get(name) || { name, yes: 0, all: 0 };
		p.all++;
		if (v.yes) p.yes++;
		pairs.set(name, p);
	}
}
const often = [...pairs.values()].filter((p) => p.all >= 4).map((p) => ({ ...p, lift: (p.yes + 4 * usual) / (p.all + 4) - usual })).sort((a, b) => b.lift - a.lift);
console.log(`pairs, best\n${often.slice(0, 15).map(row).join('\n')}\n\npairs, worst\n${often.slice(-15).reverse().map(row).join('\n')}\n`);

for (const yes of [true, false]) {
	const said = WHY.map((w) => [w, votes.filter((v) => v.yes === yes && v.why.includes(w))]).filter(([, l]) => l.length);
	for (const [w, l] of said) console.log(`${yes ? 'yes' : 'no'} because of ${w}, ${l.length}: ${l.map((v) => traitsOf(readArt(v.code))[{ subject: 'model', style: 'style', colors: 'palette', layout: 'layout', effects: 'effect' }[w]].join('+')).join(' ')}`);
}

// --- Sheets ------------------------------------------------------------------------------

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const COLS = 8;
const PER = 48;

async function sheets() {
	mkdirSync(folder, { recursive: true });
	const site = await startSite();
	const home = mkdtempSync(join(tmpdir(), 'votes-'));
	const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', `${site.url}package.json`], { stdio: ['ignore', 'ignore', 'pipe'] });
	try {
		const port = await new Promise((done, fail) => {
			let said = '';
			chrome.on('error', fail);
			chrome.on('exit', () => fail(new Error(`Chrome did not start: ${said}`)));
			chrome.stderr.on('data', (d) => {
				said += d;
				const m = /ws:\/\/[^:]+:(\d+)\//.exec(said);
				if (m) done(m[1]);
			});
		});
		let page;
		while (!page) page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page' && t.url.startsWith(site.url));
		const ws = new WebSocket(page.webSocketDebuggerUrl);
		await new Promise((done) => (ws.onopen = done));
		const ask = async (expression) => {
			const got = new Promise((done) => (ws.onmessage = (m) => done(JSON.parse(m.data))));
			ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
			const { result, error } = await got;
			if (error || result.exceptionDetails) throw new Error(error?.message || result.exceptionDetails.exception?.description);
			return result.result.value;
		};
		while ((await ask('document.readyState')) !== 'complete') await new Promise((done) => setTimeout(done, 50));
		const draw = async (list, from) => {
			const code = `(${async (list, from, cols, site) => {
				const { drawArt } = await import(`${site}js/embed.js`);
				const px = 240;
				const sheet = new OffscreenCanvas(cols * px, Math.ceil(list.length / cols) * px);
				const c = sheet.getContext('2d');
				c.font = '600 15px monospace';
				for (const [i, code] of list.entries()) {
					const one = document.createElement('canvas');
					await drawArt(one, code, { width: px, height: px, dpr: 1, save: false });
					const [x, y] = [(i % cols) * px, Math.floor(i / cols) * px];
					c.drawImage(one, x, y);
					c.fillStyle = '#000';
					c.fillRect(x, y, 34, 20);
					c.fillStyle = '#fff';
					c.fillText(from + i + 1, x + 4, y + 15);
				}
				const r = new FileReader();
				r.readAsDataURL(await sheet.convertToBlob({ type: 'image/jpeg', quality: 0.88 }));
				await new Promise((done) => (r.onload = done));
				return r.result;
			}})(${JSON.stringify(list)}, ${from}, ${COLS}, ${JSON.stringify(site.url)})`;
			return Buffer.from((await ask(code)).split(',')[1], 'base64');
		};
		for (const yes of [true, false]) {
			const word = yes ? 'yes' : 'no';
			const list = votes.filter((v) => v.yes === yes);
			for (let i = 0; i < list.length; i += PER) {
				const file = join(folder, `${word}-${i / PER + 1}.jpg`);
				writeFileSync(file, await draw(list.slice(i, i + PER).map((v) => v.code), i));
				console.log(`\n${file}`);
			}
			list.forEach((v, i) => {
				const a = readArt(v.code);
				console.log(`  ${word} ${i + 1}: ${[a.model, a.style, a.palette, a.scheme, a.layout, a.surface, a.effects.map(([e]) => e).join('+') || '-'].join(' ')}${v.why.length ? ` (${v.why.join(', ')})` : ''}`);
			});
		}
		ws.close();
	} finally {
		const over = new Promise((done) => chrome.once('exit', done));
		chrome.kill();
		await over;
		rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
		site.close();
	}
}
if (folder) await sheets();
