// Draws art onto any canvas. There is one WebGL context for all of them and one picture at
// a time; what was drawn is kept, in memory and across visits.

import { FORMATS, planOf, readArt, writeArt } from './art.js';
import { Glass, Lost, paint } from './draw.js';
import { PALETTES, lightness } from './color.js';
import { dice } from './dice.js';

// The shorter side, in steps, so that near sizes share one drawing.
const SIZES = [256, 448, 640, 896, 1280, 1792, 2400, 3000];
const STORE = 'seeker-art-2';
const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
// How many pixels stay in memory, and how many pictures on the disk.
const ROOM = phone ? 10e6 : 26e6;
const SHELF = phone ? 120 : 300;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const sizeFor = (px) => SIZES.find((s) => s >= px * 0.94) || SIZES.at(-1);

// --- In memory ------------------------------------------------------------------------------

const kept = new Map();
let filled = 0;

function recall(key) {
	if (glass?.gl.isContextLost()) forget();
	const image = kept.get(key);
	if (!image) return null;
	kept.delete(key);
	kept.set(key, image);
	return image;
}

// Pictures live where the context did, and are lost with it.
function forget() {
	for (const image of kept.values()) image.close?.();
	kept.clear();
	filled = 0;
	glass = null;
}

function keep(key, image) {
	if (kept.has(key)) return;
	kept.set(key, image);
	filled += image.width * image.height;
	for (const [old, gone] of kept) {
		if (filled <= ROOM || old === key) break;
		kept.delete(old);
		filled -= gone.width * gone.height;
		// Someone may be drawing from it right now.
		setTimeout(() => gone.close?.(), 2000);
	}
}

// --- Across visits ------------------------------------------------------------------------------

const address = (key) => `${location.origin}/${STORE}/${encodeURIComponent(key)}`;
const shelf = () => (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(STORE).catch(() => null));
let put = 0;

async function fetchKept(key) {
	try {
		const found = await (await shelf())?.match(address(key));
		return found ? await createImageBitmap(await found.blob()) : null;
	} catch {
		return null;
	}
}

async function store(key, image) {
	try {
		const c = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(image.width, image.height);
		[c.width, c.height] = [image.width, image.height];
		c.getContext('2d').drawImage(image, 0, 0);
		if (kept.get(key) !== image || glass?.gl.isContextLost()) return;
		const blob = await blobOf(c, 'image/webp', 0.88);
		const box = await shelf();
		if (!box || !blob) return;
		await box.put(address(key), new Response(blob, { headers: { 'content-type': blob.type } }));
		if (put++ % 25) return;
		const all = await box.keys();
		for (const old of all.slice(0, Math.max(0, all.length - SHELF))) await box.delete(old);
	} catch {}
}

const blobOf = (c, type, quality) => (c.convertToBlob ? c.convertToBlob({ type, quality }) : new Promise((done) => c.toBlob(done, type, quality)));

// --- The glass --------------------------------------------------------------------------------------

let glass = null;
let had = false;
let none = false;

function glassNow() {
	if (none) return null;
	if (glass && !glass.gl.isContextLost()) return glass;
	if (glass) forget();
	try {
		glass = new Glass();
		had = true;
		return glass;
	} catch {
		none = !had;
		return null;
	}
}

// Whether pictures can be drawn here at all.
export const canDraw = () => !!glassNow();

// Lets the page go on until the picture is really there.
async function settled({ gl }) {
	const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
	gl.flush();
	for (let i = 0; sync && i < 400; i++) {
		await wait(i < 4 ? 0 : 4);
		if (gl.isContextLost() || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) break;
	}
	gl.deleteSync(sync);
}

async function develop(art, px) {
	for (let tries = 0; tries < 3; tries++) {
		const g = glassNow();
		if (!g && none) return null;
		if (!g) {
			await wait(250 * (tries + 1));
			continue;
		}
		try {
			const canvas = await paint(g, planOf(art), Math.min(px, g.most));
			const image = canvas.transferToImageBitmap ? canvas.transferToImageBitmap() : await createImageBitmap(canvas);
			await settled(g);
			if (g.gl.isContextLost()) throw new Lost('lost');
			if (px > 1300) g.clear();
			return image;
		} catch (error) {
			if (!(error instanceof Lost) && !g.gl.isContextLost()) {
				console.warn('SEEKER ART', writeArt(art), error);
				return null;
			}
			forget();
			await wait(250 * (tries + 1));
		}
	}
	return null;
}

const queue = [];
let busy = false;

// Runs `job` when everything asked for before it is done, or with `first` as the next one.
function enqueue(job, first = false) {
	return new Promise((done) => {
		queue[first ? 'unshift' : 'push']({ job, done });
		if (!busy) work();
	});
}

async function work() {
	busy = true;
	while (queue.length) {
		const { job, done } = queue.shift();
		try {
			done(await job());
		} catch {
			done(null);
		}
		await wait(0);
	}
	busy = false;
}

const coming = new Map();

// An image of the art, `px` on its shorter side. `save: false` is for what changes at once.
async function imageOf(art, px, { save = true, first = false, wanted = () => true } = {}) {
	const key = `${writeArt(art)}@${px}`;
	const have = recall(key);
	if (have) return have;
	if (coming.has(key)) return coming.get(key);
	const job = (async () => {
		const old = save ? await fetchKept(key) : null;
		if (old) {
			keep(key, old);
			return old;
		}
		const image = await enqueue(() => (wanted() ? develop(art, px) : null), first);
		if (!image) return null;
		if (px <= 1300) keep(key, image);
		if (save && px <= 900) setTimeout(() => store(key, image), 300);
		return image;
	})();
	coming.set(key, job);
	try {
		return await job;
	} finally {
		coming.delete(key);
	}
}

// --- On a canvas -----------------------------------------------------------------------------------------

// Without WebGL: its colors, and something simple in them.
function plain(c, w, h, art) {
	const p = PALETTES[art.inner || art.palette];
	const roll = dice(`plain ${art.seed}`);
	const s = Math.min(w, h);
	const sky = c.createLinearGradient(0, 0, w * 0.2, h);
	sky.addColorStop(0, p[0]);
	sky.addColorStop(1, lightness(p[0]) > 0.4 ? p[2] : p[1]);
	c.fillStyle = sky;
	c.fillRect(0, 0, w, h);
	const x = w > h * 2 ? w * 0.76 : w * roll.between(0.4, 0.6);
	c.save();
	c.translate(x, h * roll.between(0.45, 0.55));
	c.rotate(roll.pick([0, 0, 0.3, -0.4]));
	const n = roll.int(4, 9);
	for (let i = 0; i < n; i++) {
		const [ww, hh] = [s * roll.between(0.12, 0.5), (s * 0.62) / n];
		c.fillStyle = i === 2 ? art.accent || p[4] : i % 3 === 0 ? p[3] : i % 3 === 1 ? p[1] : p[2];
		c.fillRect(-ww / 2 + s * roll.between(-0.05, 0.05), -s * 0.31 + i * hh, ww, hh * 0.86);
	}
	c.restore();
}

const turns = new WeakMap();

// Draws `art` (an object or a code) on a canvas of width × height CSS pixels. Resolves when
// it is there, with true, or false if something newer was asked for meanwhile. `first` goes
// before others that wait. `title` and
// `by` are taken and not used: no picture has words.
export async function drawArt(canvas, art, { width, height, dpr = Math.min(2, globalThis.devicePixelRatio || 1), save = true, first = false } = {}) {
	if (typeof art === 'string') art = readArt(art);
	if (!art) return false;
	const ratio = FORMATS[art.format];
	width ||= canvas.clientWidth || 300;
	height ||= width / ratio;
	const [w, h] = [Math.max(1, Math.round(width * dpr)), Math.max(1, Math.round(height * dpr))];
	const turn = (turns.get(canvas) || 0) + 1;
	turns.set(canvas, turn);
	const mine = () => turns.get(canvas) === turn;
	// As large as it takes to fill the canvas.
	const px = sizeFor(Math.max(h * Math.max(1, 1 / ratio), (w / ratio) * Math.max(1, 1 / ratio)) * (ratio < 1 ? ratio : 1));
	let image = await imageOf(art, px, { save, first, wanted: save ? undefined : mine });
	// Another canvas asked for it, and then did not want it.
	if (!image && mine() && canDraw()) image = await imageOf(art, px, { save, first });
	if (!mine()) return false;
	if (canvas.width !== w) canvas.width = w;
	if (canvas.height !== h) canvas.height = h;
	const c = canvas.getContext('2d');
	if (!image) {
		plain(c, w, h, art);
		return true;
	}
	const k = Math.max(w / image.width, h / image.height);
	const [iw, ih] = [image.width * k, image.height * k];
	c.imageSmoothingEnabled = true;
	c.imageSmoothingQuality = 'high';
	// What is cut off goes from the calm side of a banner.
	c.drawImage(image, (w - iw) * (art.format === 'banner' ? 0.85 : 0.5), (h - ih) / 2, iw, ih);
	return true;
}

// The picture as a PNG, `px` on its longer side.
export async function pngOf(art, px = 3000) {
	const ratio = FORMATS[art.format];
	const short = Math.round(Math.min(px, 3000) / Math.max(ratio, 1 / ratio));
	// Smaller where a device has no room for it.
	let image = null;
	for (let size = short; !image && size > 200 && canDraw(); size = Math.round(size * 0.6)) image = await enqueue(() => develop(art, size));
	const c = document.createElement('canvas');
	[c.width, c.height] = image ? [image.width, image.height] : [Math.round(short * ratio), short];
	const ctx = c.getContext('2d');
	image ? ctx.drawImage(image, 0, 0) : plain(ctx, c.width, c.height, art);
	image?.close?.();
	return blobOf(c, 'image/png');
}
