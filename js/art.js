// A picture as a few letters.
//
// An art object is flat: a format, a seed, and a value for everything in PARTS. The seed
// alone settles all of them by the rules in taste.js; a code is the seed and only what
// was changed after. The same code is the same picture for good, so what is here, the
// orders of all lists, and the rules stay as they are; something new is a new version.

import { dice, newSeed, seedFrom, clamp } from './dice.js';
import { MODEL_NAMES } from './models.js';
import { STYLES } from './styles.js';
import { EFFECT_NAMES, SURFACES } from './effects.js';
import { LAYOUTS, LAYOUT_NAMES } from './layouts.js';
import { PALETTES, PALETTE_NAMES, isDark, lightness } from './color.js';
import { MARKS, TRIMS } from './marks.js';
import { taste } from './taste.js';

const VERSION = 'a2.';
export const FORMATS = { cover: 1, face: 1, banner: 1480 / 300 };
const FORMAT_LETTER = { cover: 'c', face: 'f', banner: 'b' };
export const STYLE_NAMES = Object.keys(STYLES);
export const SCHEMES = ['plain', 'bold', 'quiet', 'dark', 'white'];
const SEED = 9;

const one = (list) => ({ kind: 'one', list });
const num = (min, max, steps) => ({ kind: 'num', min, max, steps });
const seed = { kind: 'seed' };

// name: [letters in a code, what it can be, which lock holds it]
export const PARTS = {
	model: ['mo', one(MODEL_NAMES), 'model'],
	modelSeed: ['ms', seed, 'model'],
	yaw: ['cy', num(-0.5, 0.5, 100), 'model'],
	pitch: ['cp', num(-0.24, 0.24, 48), 'model'],
	turn: ['cr', num(-0.5, 0.5, 100), 'model'],
	zoom: ['cz', num(0.3, 3, 135), 'layout'],
	x: ['cx', num(-3, 3, 240), 'layout'],
	y: ['cv', num(-1, 1, 80), 'layout'],
	style: ['st', one(STYLE_NAMES), 'style'],
	scheme: ['sc', one(SCHEMES), 'colors'],
	contrast: ['ct', num(0.6, 2, 28), 'style'],
	detail: ['de', num(0.5, 1.5, 20), 'style'],
	way: ['wa', num(0, 1, 20), 'style'],
	side: ['ls', num(-1, 1, 40), 'style'],
	high: ['lh', num(-0.6, 1, 32), 'style'],
	front: ['lf', num(-0.8, 1, 36), 'style'],
	soft: ['lo', num(0.001, 0.021, 20), 'style'],
	power: ['ex', num(0.4, 2, 32), 'style'],
	fog: ['fo', num(0, 1.2, 24), 'style'],
	open: ['df', num(0, 0.3, 30), 'style'],
	focus: ['dq', num(0, 1, 20), 'style'],
	model2: ['m2', one(MODEL_NAMES), 'model'],
	modelSeed2: ['n2', seed, 'model'],
	style2: ['s2', one(STYLE_NAMES), 'style'],
	model3: ['m3', one(MODEL_NAMES), 'model'],
	modelSeed3: ['n3', seed, 'model'],
	style3: ['s3', one(STYLE_NAMES), 'style'],
	palette: ['pa', one(PALETTE_NAMES), 'colors'],
	accent: ['ac', { kind: 'color' }, 'colors'],
	inner: ['pi', one(['', ...PALETTE_NAMES]), 'colors'],
	layout: ['la', one(LAYOUT_NAMES), 'layout'],
	layoutSeed: ['lt', seed, 'layout'],
	surface: ['su', one(SURFACES), 'layout'],
	relief: ['sa', num(0, 1, 10), 'layout'],
	mark: ['mk', one(MARKS), 'marks'],
	trim: ['tr', one(TRIMS), 'marks'],
	markSeed: ['mm', seed, 'marks'],
	effects: ['fx', { kind: 'effects' }, 'effects'],
	exposure: ['to', num(-1, 1, 40), 'effects'],
	punch: ['tc', num(-1, 1, 20), 'effects'],
	color: ['ts', num(0, 1.6, 32), 'effects'],
	warmth: ['tw', num(-1, 1, 20), 'effects'],
	grain: ['gr', num(0, 1, 20), 'effects'],
	edges: ['vi', num(0, 1, 20), 'effects'],
	faded: ['fa', num(0, 1, 20), 'effects'],
	chance: ['gs', seed, 'effects'],
};
export const LOCKS = ['model', 'style', 'layout', 'colors', 'marks', 'effects'];
const BY_LETTERS = new Map(Object.entries(PARTS).map(([name, [letters]]) => [letters, name]));

// --- Values ------------------------------------------------------------------------------

// The nearest value a code can hold, or null for what is not one.
export function settle(name, v) {
	const [, is] = PARTS[name];
	if (is.kind === 'one') return is.list.includes(v) ? v : null;
	if (is.kind === 'num') {
		if (!Number.isFinite(v)) return null;
		const k = Math.round(((clamp(v, is.min, is.max) - is.min) / (is.max - is.min)) * is.steps);
		return Number((is.min + (k / is.steps) * (is.max - is.min)).toFixed(5));
	}
	if (is.kind === 'seed') return /^[a-z0-9]{1,8}$/.test(v) ? v : null;
	if (is.kind === 'color') return v === '' || /^#[0-9a-f]{6}$/.test(v) ? v : null;
	if (!Array.isArray(v) || v.length > 8) return null;
	const out = [];
	for (const e of v) {
		if (!Array.isArray(e) || !EFFECT_NAMES.includes(e[0]) || !Number.isFinite(e[1]) || out.some(([n]) => n === e[0])) return null;
		out.push([e[0], clamp(Math.round(e[1] * 9), 1, 9) / 9]);
	}
	return out;
}

function toText(name, v) {
	const [, is] = PARTS[name];
	if (is.kind === 'one') return is.list.indexOf(v).toString(36);
	if (is.kind === 'num') return Math.round(((v - is.min) / (is.max - is.min)) * is.steps).toString(36);
	if (is.kind === 'seed') return v;
	if (is.kind === 'color') return v ? v.slice(1) : '-';
	return v.length ? v.map(([n, a]) => EFFECT_NAMES.indexOf(n).toString(36) + Math.round(a * 9)).join('') : '-';
}

function fromText(name, t) {
	const [, is] = PARTS[name];
	if (is.kind === 'one' || is.kind === 'num') {
		if (!/^[0-9a-z]{1,2}$/.test(t)) return null;
		const k = parseInt(t, 36);
		if (is.kind === 'one') return is.list[k] ?? null;
		return k > is.steps ? null : Number((is.min + (k / is.steps) * (is.max - is.min)).toFixed(5));
	}
	if (is.kind === 'seed') return settle(name, t);
	if (is.kind === 'color') return t === '-' ? '' : settle(name, `#${t}`);
	if (t === '-') return [];
	if (!/^([0-9a-z][1-9]){1,8}$/.test(t)) return null;
	return settle(name, Array.from({ length: t.length / 2 }, (_, i) => [EFFECT_NAMES[parseInt(t[i * 2], 36)], Number(t[i * 2 + 1]) / 9]));
}

const same = (a, b) => (Array.isArray(a) ? JSON.stringify(a) === JSON.stringify(b) : a === b);

// --- Art -----------------------------------------------------------------------------------

// Everything a seed settles.
export function grow(format, text) {
	const made = taste(dice(`seeker ${format} ${text}`), format);
	const art = { format, seed: text };
	for (const name in PARTS) {
		const v = settle(name, made[name]);
		if (v === null) throw new Error(`no ${name}: ${made[name]}`);
		art[name] = v;
	}
	return art;
}

export function writeArt(art) {
	const plain = grow(art.format, art.seed);
	let code = VERSION + FORMAT_LETTER[art.format] + art.seed;
	for (const name in PARTS) {
		const v = settle(name, art[name]);
		if (v !== null && !same(v, plain[name])) code += `.${PARTS[name][0]}${toText(name, v)}`;
	}
	return code;
}

// Codes come from strangers: anything that is not one is null.
export function readArt(code) {
	if (typeof code !== 'string' || code.length > 400) return null;
	const m = /^a2\.([cfb])([a-z0-9]{1,12})((?:\.[a-z0-9]{2}[a-z0-9-]{1,16})*)$/.exec(code);
	if (!m) return null;
	const format = Object.keys(FORMAT_LETTER).find((f) => FORMAT_LETTER[f] === m[1]);
	const art = grow(format, m[2]);
	const seen = new Set();
	for (const part of m[3].split('.').slice(1)) {
		const name = BY_LETTERS.get(part.slice(0, 2));
		if (!name || seen.has(name)) return null;
		seen.add(name);
		const v = fromText(name, part.slice(2));
		if (v === null) return null;
		art[name] = v;
	}
	return art;
}

// --- New ones ---------------------------------------------------------------------------------

// How alike two pictures would look, by what they are made of.
function alike(a, b) {
	const light = (art) => lightness(PALETTES[art.inner && art.layout !== 'sheet' ? art.inner : art.palette][0]);
	return (a.model === b.model ? 3 : 0) + (a.style === b.style ? 1.6 : 0) + (a.layout === b.layout && a.layout !== 'full' ? 1.4 : 0) + (a.palette === b.palette ? 1.6 : 0) + (Math.abs(light(a) - light(b)) < 0.15 ? 0.9 : 0) + (a.surface === b.surface && a.surface !== 'plain' && a.surface !== 'paper' ? 1 : 0) + (a.effects[0]?.[0] === b.effects[0]?.[0] ? 0.4 : 0);
}

const lately = [];

// A new one, unlike the last few.
export function randomArt({ format = 'cover' } = {}) {
	let best = null;
	let least = Infinity;
	for (let i = 0; i < 7; i++) {
		const art = grow(format, newSeed(SEED));
		const sum = lately.reduce((s, b, k) => s + alike(art, b) / (1 + k * 0.45), 0);
		if (sum < least) [best, least] = [art, sum];
	}
	lately.unshift(best);
	lately.length = Math.min(lately.length, 6);
	return best;
}

// How much goes on in a picture, 0 to 1.
const BUSY = { full: 0.1, window: 0, disc: 0, figure: 0.2, twin: 0.3, echo: 0.5, band: 0.3, lens: 0.5, split: 0.6, slices: 0.7, sheet: 0.8, collage: 1 };
const CALM = { peaks: -0.25, trees: -0.25, sea: -0.35, moon: -0.35, ice: -0.25, lamps: -0.2, slabs: -0.3, plume: -0.1, canyon: -0.2, rocks: -0.2, liquid: -0.1, silos: -0.15, bridge: -0.1, fracture: 0.3, cables: 0.25, works: 0.25, scaffold: 0.2, needles: 0.2, basalt: 0.1, strands: 0.1, mass: 0.1, facade: 0.15 };
function unrest(art) {
	const fx = art.effects.reduce((s, [n, a]) => s + ({ sort: 0.35, mosh: 0.45, scan: 0.25, cells: 0.25, negative: 0.2, split: 0.12, bloom: -0.05, tilt: -0.12 }[n] || 0.03) * (0.5 + a), 0);
	return clamp(0.32 + 0.4 * BUSY[art.layout] + (CALM[art.model] || 0) + fx - art.fog * 0.2 + (art.contrast - 1.2) * 0.2);
}

// What something has until it is given a picture of its own: always the same for the same
// text, calmer for slow songs.
export function artFor(text, { format = 'cover', pace = null } = {}) {
	const roll = dice(`for ${format} ${text}`);
	const want = { slow: 0.1, steady: 0.42, fast: 0.85 }[pace];
	let best = null;
	let least = Infinity;
	for (let i = 0; i < (want === undefined ? 1 : 5); i++) {
		const art = grow(format, seedFrom(roll, SEED));
		const off = want === undefined ? 0 : Math.abs(unrest(art) - want);
		if (off < least) [best, least] = [art, off];
	}
	return best;
}

// Rolls again and keeps what is locked. `locks` is a list of names from LOCKS.
export function reroll(art, locks = []) {
	const next = randomArt({ format: art.format });
	const held = new Set(locks);
	for (const name in PARTS) if (held.has(PARTS[name][2])) next[name] = art[name];
	// Pale inks on pale paper are nothing: a style held with new colors, or colors with a
	// new style, take a partner that suits them.
	if (held.has('style') !== held.has('colors')) {
		for (let i = 0; i < 40 && !suits(next); i++) {
			const other = grow(art.format, newSeed(SEED));
			for (const name in PARTS) if (PARTS[name][2] === (held.has('style') ? 'colors' : 'style')) next[name] = other[name];
		}
	}
	return next;
}

// One part anew, the rest as it is.
export function rerollPart(art, lock) {
	return reroll(art, LOCKS.filter((l) => l !== lock));
}

const DARK_ONLY = new Set(['night', 'chalk', 'points', 'xray']);
const PALE_ONLY = new Set(['pen', 'dots', 'engrave', 'graphite', 'levels', 'copy', 'riso']);
export function suits(art) {
	const pal = PALETTES[art.inner || art.palette];
	return DARK_ONLY.has(art.style) ? isDark(pal) : PALE_ONLY.has(art.style) ? !isDark(pal) : true;
}

// The same art in another shape.
export function reshape(art, format) {
	if (art.format === format) return art;
	const next = grow(format, art.seed);
	const own = ['zoom', 'x', 'y', 'layout', 'layoutSeed', 'detail', ...(format === 'face' ? ['mark', 'trim', 'effects'] : [])];
	for (const name in PARTS) if (!own.includes(name)) next[name] = art[name];
	return next;
}

// --- From art to what draw.js draws ---------------------------------------------------------------

export function planOf(art) {
	const ratio = FORMATS[art.format];
	const [w, h] = ratio >= 1 ? [ratio, 1] : [1, 1 / ratio];
	const colors = (name) => {
		const p = [...PALETTES[name]];
		if (art.accent) p[4] = art.accent;
		return p;
	};
	const palette = colors(art.palette);
	const inner = art.inner ? colors(art.inner) : palette;
	const layout = LAYOUTS[art.layout](dice(`layout ${art.layoutSeed}`), { w, h, format: art.format });
	const chance = dice(`chance ${art.chance}`);
	const shots = layout.shots.map((s, i) => {
		const r = dice(`shot ${i} ${art.layoutSeed}`);
		const first = i === 0 || s.same;
		const small = s.w / s.h;
		return {
			w: s.w,
			h: s.h,
			same: s.same,
			alone: !!s.alone,
			model: first ? art.model : i === 1 ? art.model2 : art.model3,
			seed: first ? art.modelSeed : i === 1 ? art.modelSeed2 : art.modelSeed3,
			style: i === 0 ? art.style : i === 1 ? art.style2 : art.style3,
			camera: { yaw: first ? art.yaw : r.between(-0.1, 0.1), pitch: first ? art.pitch : 0, roll: first ? art.turn : 0, zoom: first ? art.zoom : r.between(0.9, 1.5), x: first ? art.x + (s.side || 0) : r.between(-0.2, 0.2), y: first ? art.y : 0, center: small > 3 ? 0.4 : s.side ? 0 : 1 },
			light: { side: art.side, high: art.high, front: art.front, soft: art.soft, room: 0 },
			fog: art.fog,
			contrast: art.contrast,
			detail: Math.min(1.5, art.detail),
			way: art.way,
			strong: art.power,
			scheme: art.scheme,
			open: i === 0 || s.same ? art.open : art.open * 0.5,
			focus: art.focus,
			palette: inner,
			grain: 1 + chance() * 40,
		};
	});
	// Inks let through what is under them; on top of another view they bring their own paper.
	const layers = layout.layers.map((l, i) => (!l.flat && i > 0 && !shots[l.shot].alone ? { ...l, under: inner[0] } : l));
	const dark = lightness(palette[0]) < 0.42;
	// What is under the marks settles their color.
	const on = layout.bar ? { ground: palette[0], ink: palette[1], accent: palette[4], body: palette[2], second: palette[3] }[layout.bar.color] : palette[0];
	const pale = lightness(on) > 0.42;
	const marks = art.mark === 'none' && art.trim === 'none' ? null : {
		mark: art.mark, trim: art.trim, seed: art.markSeed,
		where: { color: pale ? palette[1] : lightness(palette[2]) > 0.45 ? palette[2] : palette[5], second: on === palette[4] ? (pale ? palette[1] : palette[5]) : palette[4], free: layout.bar ? layout.bar.free : [0, 0, 1, 1], pad: layout.bar ? Math.min(0.045, layout.bar.thin * 0.2) : 0.05 },
	};
	const fx = art.effects.map(([name, amount]) => {
		const r = dice(`${name} ${art.chance}`);
		return [name, amount, r(), argOf(name, r, { w, h, palette, dark, seed: r() })];
	});
	return {
		format: art.format, w, h, palette, shots, layers, marks, fx,
		layerSeed: 1 + chance() * 30,
		surface: { kind: art.surface, amount: art.relief, seed: chance() * 20, arg: [art.format === 'banner' ? 0.3 : chance.pick([0.12, 0.88]), chance.chance(0.6) ? 1 : 0, chance(), 0] },
		tone: [art.exposure, art.punch, art.color, art.warmth],
		last: [art.grain, art.surface === 'plain' || art.surface === 'smoke' ? 0.15 : 0.8 * art.relief, art.edges, art.faded],
	};
}

// What an effect needs to know besides how much.
function argOf(name, r, { w, h, dark }) {
	switch (name) {
		case 'sort': {
			const a = r.pick([0, 1.5708, 1.5708, 0, 0.7854, -0.7854, 2.1, 1.1]);
			const s = r.sign();
			return [Math.cos(a) * s, Math.sin(a) * s, r.between(0.07, 0.16), r.pick([1.1, 1.1, 0.8])];
		}
		case 'scan': return [r.between(0.25, 0.75), r.sign(), r.chance(w > 2 ? 1 : 0.35) ? 1 : 0, 0];
		case 'split': {
			const a = r() * 6.28;
			return [Math.cos(a), Math.sin(a), r.chance(0.6) ? 1 : 0, 0];
		}
		case 'bloom': return [0, 0, dark ? r.between(0.25, 0.5) : 0.8, 0];
		case 'tilt': return [r.between(-0.2, 0.2), r.between(-0.2, 0.2), r.chance(0.5) ? 1 : 0, r.between(-0.5, 0.5) + 1.57];
		case 'leak': return [r.int(0, 3), 0, 0, 0];
		case 'negative': return [w * r.between(0.3, 0.8), h * r.between(0.3, 0.7), r.between(0.12, 0.34), r.chance(0.4) ? 1 : 0];
		case 'folds': return [r.int(0, 2), r.int(0, 1), r.pick([0, 0.4, 1]), 0];
		case 'scratch': case 'dust': return [r() * 3.14, dark || r.chance(0.3) ? 1 : 0, 0, 0];
		case 'wrap': return [r() * 3.14, 0, 0, 0];
		default: return [0, 0, 0, 0];
	}
}
