// What somebody thinks of pictures: which one to ask about next, and all of it as text.

import { grow, readArt, writeArt } from './art.js';
import { PALETTES, lightness } from './color.js';
import { hash, newSeed } from './dice.js';

export const WHY = ['subject', 'style', 'colors', 'layout', 'effects'];

// Letters for the taste as it is now. A code only means the same picture while they stay.
export function tasteMark() {
	return hash(JSON.stringify(Array.from({ length: 60 }, (_, i) => grow('cover', `probe${i}`)))).toString(36);
}

// What a picture is made of, in words that can be counted.
export function traitsOf(art) {
	const light = lightness(PALETTES[art.inner || art.palette][0]);
	const many = ['lens', 'split', 'sheet', 'collage'].includes(art.layout);
	return {
		model: [art.model],
		style: [art.style],
		palette: [art.palette],
		scheme: [art.scheme],
		ground: [light < 0.2 ? 'black' : light < 0.45 ? 'deep' : light < 0.72 ? 'middle' : 'pale'],
		layout: [art.layout],
		surface: [art.surface],
		effect: art.effects.length ? art.effects.map(([name]) => name) : ['none'],
		signs: [art.mark !== 'none' || art.trim !== 'none' ? 'yes' : 'no'],
		size: [many || art.layout === 'figure' ? 'other' : art.zoom < 0.8 ? 'far' : art.zoom > 1.25 ? 'close' : 'whole'],
	};
}

// Another picture as they come, but rather of what has been asked about least.
const EVEN = { model: 3, style: 2, layout: 0.6, palette: 0.6 };
export function nextArt(asked, seed = newSeed) {
	const count = {};
	for (const art of asked) for (const k in EVEN) count[`${k} ${art[k]}`] = (count[`${k} ${art[k]}`] || 0) + 1;
	let best = null;
	let least = Infinity;
	for (let i = 0; i < 16; i++) {
		const art = grow('cover', seed(10));
		const sum = Object.entries(EVEN).reduce((s, [k, w]) => s + w * (count[`${k} ${art[k]}`] || 0) * (k === 'model' ? 3 : 1), 0);
		if (sum < least) [best, least] = [art, sum];
	}
	return best;
}

// --- As text ----------------------------------------------------------------------------

// votes: [{ code, yes, why: [...] }]
export function writeVotes(votes, mark) {
	const line = (v) => v.code + (v.why.length ? `(${v.why.join(',')})` : '');
	const of = (yes) => votes.filter((v) => v.yes === yes);
	return [`SEEKER ART votes, taste ${mark}`, '', `yes ${of(true).length}`, of(true).map(line).join(' '), '', `no ${of(false).length}`, of(false).map(line).join(' '), ''].join('\n');
}

export function readVotes(text) {
	const mark = /taste ([a-z0-9]+)/.exec(text)?.[1] || null;
	const votes = [];
	let yes = null;
	for (const [word, head, code, why] of text.matchAll(/\b(yes|no) \d+|(a\d+\.[a-z0-9.-]+)(?:\(([a-z,]+)\))?/g)) {
		if (head) yes = head === 'yes';
		else if (yes !== null && readArt(code)) votes.push({ code, yes, why: (why || '').split(',').filter((w) => WHY.includes(w)) });
		else if (yes !== null) throw new Error(`not a picture: ${word}`);
	}
	return { mark, votes };
}

// How often each trait was liked: [{ kind, name, yes, all, lift }], the most liked first. `lift`
// is how far it is from the usual, held back while there are few votes.
export function tally(votes) {
	const usual = votes.filter((v) => v.yes).length / (votes.length || 1);
	const found = new Map();
	for (const v of votes) {
		for (const [kind, names] of Object.entries(traitsOf(readArt(v.code)))) {
			for (const name of names) {
				const key = `${kind} ${name}`;
				if (!found.has(key)) found.set(key, { kind, name, yes: 0, all: 0 });
				const t = found.get(key);
				t.all++;
				if (v.yes) t.yes++;
			}
		}
	}
	return [...found.values()].map((t) => ({ ...t, lift: (t.yes + 4 * usual) / (t.all + 4) - usual })).sort((a, b) => b.lift - a.lift);
}

export const voteFor = (art, yes, why = []) => ({ code: writeArt(art), yes, why });
