// Votes: asked about evenly, written and read back whole.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readArt } from '../js/art.js';
import { MODEL_NAMES } from '../js/models.js';
import { dice, seedFrom } from '../js/dice.js';
import { WHY, nextArt, readVotes, tally, tasteMark, voteFor, writeVotes } from '../js/votes.js';

function some(n, like = () => true) {
	const roll = dice('votes');
	const asked = [];
	for (let i = 0; i < n; i++) asked.push(nextArt(asked, () => seedFrom(roll, 10)));
	return asked.map((art) => voteFor(art, like(art), roll.shuffle(WHY).slice(0, roll.int(0, 2))));
}

test('votes survive being text', () => {
	const votes = some(60, (a) => a.style === 'fog' || a.model === 'canyon');
	const { mark, votes: back } = readVotes(`hey, here:\n${writeVotes(votes, tasteMark())}\nbye`);
	assert.equal(mark, tasteMark());
	const sorted = (list) => [...list].sort((a, b) => (a.code < b.code ? -1 : 1));
	assert.deepEqual(sorted(back), sorted(votes));
});

test('a hundred pictures show nearly every model, and none of them often', () => {
	const count = {};
	for (const v of some(100)) count[readArt(v.code).model] = (count[readArt(v.code).model] || 0) + 1;
	assert.ok(Object.keys(count).length >= MODEL_NAMES.length - 6, `${Object.keys(count).length} models`);
	assert.ok(Math.max(...Object.values(count)) <= 7, JSON.stringify(count));
});

test('what is liked comes first', () => {
	const all = tally(some(200, (a) => a.style === 'fog')).filter((t) => t.kind === 'style');
	assert.equal(all[0].name, 'fog');
	assert.equal(all[0].yes, all[0].all);
});
