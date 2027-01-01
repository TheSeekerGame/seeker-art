// Codes: small, the same for good, and safe to take from strangers.

import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, LOCKS, FORMATS, grow, readArt, writeArt, artFor, randomArt, reroll, rerollPart, reshape, settle, planOf, suits } from '../js/art.js';
import { dice, newSeed } from '../js/dice.js';

const formats = Object.keys(FORMATS);
const RADIO = /^a\d{1,3}\.[A-Za-z0-9_.-]{1,400}$/;

// Another value for a part, from what it may be.
function other(roll, name) {
	const [, is] = PARTS[name];
	if (is.kind === 'one') return roll.pick(is.list);
	if (is.kind === 'num') return roll.between(is.min, is.max);
	if (is.kind === 'seed') return 'zz' + roll.int(10, 99);
	if (is.kind === 'color') return '#' + roll.int(0, 0xffffff).toString(16).padStart(6, '0');
	return [['sort', roll()], ['folds', roll()], ['dew', roll()]].slice(0, roll.int(0, 3));
}

test('a new picture is a seed of few letters', () => {
	for (const format of formats) {
		for (let i = 0; i < 200; i++) {
			const code = writeArt(randomArt({ format }));
			assert.ok(code.length <= 14, code);
			assert.match(code, RADIO);
		}
	}
});

test('10,000 random codes stay valid, short, and the same', () => {
	const roll = dice('ten thousand');
	const names = Object.keys(PARTS);
	for (let i = 0; i < 10000; i++) {
		const art = grow(formats[i % 3], `t${i.toString(36)}`);
		const n = i % 10 === 0 ? names.length : roll.int(0, 6);
		for (const name of roll.shuffle(names).slice(0, n)) art[name] = settle(name, other(roll, name));
		const code = writeArt(art);
		assert.ok(code.length <= 300, `${code.length} ${code}`);
		assert.match(code, RADIO);
		const back = readArt(code);
		assert.deepEqual(back, art);
		assert.equal(writeArt(back), code);
	}
});

test('the same seed is the same art, and its plan too', () => {
	for (const format of formats) {
		for (let i = 0; i < 300; i++) {
			const [a, b] = [grow(format, `s${i}`), grow(format, `s${i}`)];
			assert.deepEqual(a, b);
			const [p, q] = [planOf(a), planOf(b)];
			assert.deepEqual(p, q);
			assert.ok(p.shots.length >= 1 && p.shots.length <= 3);
			for (const l of p.layers) assert.ok(l.flat || p.shots[l.shot], 'every layer has something to show');
			for (const v of JSON.stringify(p).match(/null|NaN|undefined/g) || []) assert.ok(v === 'null' && p.marks === null);
		}
	}
});

test('what is not a code is null', () => {
	const good = writeArt(grow('cover', 'abc123def'));
	for (const bad of [null, undefined, 7, {}, [], '', 'a1', 'a1.', 'a2.cabc', 'a1.xabc', 'a1.cABC', `${good}.`, `${good}..`, `${good}.zz1`, `${good}.mo`, `${good}.mozz`, `${good}.mo1.mo2`, `${good}.fx00`, `${good}.fx1`, `${good}.fx1515`, `${good}.acgggggg`, `${good}.ac12345`, `${good} `, ` ${good}`, `${good}\n`, `${good}.ms`, `${good}.msABCD`, `${good}.cyzz`, '<script>', 'a1.c' + 'a'.repeat(500), `${good}.__proto__`]) assert.equal(readArt(bad), null, String(bad));
	const roll = dice('noise');
	const letters = 'abcfxz0159.-_A<% ';
	for (let i = 0; i < 5000; i++) {
		const text = 'a1.c' + Array.from({ length: roll.int(0, 40) }, () => roll.pick([...letters])).join('');
		const art = readArt(text);
		if (art) assert.deepEqual(readArt(writeArt(art)), art);
	}
});

test('anything has a picture of its own, always the same one', () => {
	for (const format of formats) {
		for (const pace of ['slow', 'steady', 'fast', null]) {
			const a = artFor('some song', { format, pace });
			assert.deepEqual(a, artFor('some song', { format, pace }));
			assert.equal(a.format, format);
			assert.ok(writeArt(a).length <= 14);
		}
	}
	const all = new Set(Array.from({ length: 500 }, (_, i) => writeArt(artFor(`song ${i}`, { format: 'cover' }))));
	assert.equal(all.size, 500);
	assert.ok(artFor('', {}).format === 'cover' && artFor('ż'.repeat(3000)));
});

test('locks keep what they hold', () => {
	for (let i = 0; i < 200; i++) {
		const art = grow(formats[i % 3], newSeed(9));
		for (const lock of LOCKS) {
			const next = reroll(art, [lock]);
			for (const name in PARTS) if (PARTS[name][2] === lock) assert.deepEqual(next[name], art[name], name);
			if (lock === 'style' || lock === 'colors') assert.ok(suits(next), `${next.style} on ${next.palette}`);
			const part = rerollPart(art, lock);
			for (const name in PARTS) if (PARTS[name][2] !== lock) assert.deepEqual(part[name], art[name], name);
			assert.deepEqual(readArt(writeArt(next)), next);
		}
	}
});

test('a picture takes another shape and stays itself', () => {
	const art = grow('cover', 'abc');
	for (const format of formats) {
		const next = reshape(art, format);
		assert.equal(next.format, format);
		assert.equal(next.model, art.model);
		assert.deepEqual(readArt(writeArt(next)), next);
	}
});

test('most pictures have no signs', () => {
	let n = 0;
	for (let i = 0; i < 4000; i++) {
		const a = grow('cover', `m${i}`);
		if (a.mark !== 'none' || a.trim !== 'none') n++;
	}
	assert.ok(n > 800 && n < 1160, `${n / 40} %`);
});
