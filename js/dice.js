// Numbers that are always the same for the same letters, and what is done with them.

export const TURN = 2 * Math.PI;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function newSeed(length = 10) {
	return Array.from(crypto.getRandomValues(new Uint8Array(length)), (x) => LETTERS[x % 36]).join('');
}

export function hash(text) {
	let h = 2166136261;
	for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
	h ^= h >>> 15;
	h = Math.imul(h, 2246822507);
	return (h ^ (h >>> 13)) >>> 0;
}

// Rolls from 0 to 1. `.pick`, `.between` and the like roll once each.
export function dice(text) {
	let h = hash(text);
	const roll = () => {
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), 1 | h);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	roll();
	roll.between = (a, b) => a + (b - a) * roll();
	roll.int = (a, b) => a + Math.floor(roll() * (b - a + 1));
	roll.pick = (list) => list[Math.floor(roll() * list.length)];
	roll.chance = (p) => roll() < p;
	roll.sign = () => (roll() < 0.5 ? -1 : 1);
	// From { name: weight }.
	roll.weigh = (weights) => {
		const all = Object.entries(weights);
		let left = roll() * all.reduce((sum, [, w]) => sum + w, 0);
		for (const [name, w] of all) if ((left -= w) < 0) return name;
		return all.at(-1)[0];
	};
	roll.shuffle = (list) => {
		const out = [...list];
		for (let i = out.length - 1; i > 0; i--) {
			const j = Math.floor(roll() * (i + 1));
			[out[i], out[j]] = [out[j], out[i]];
		}
		return out;
	};
	return roll;
}

// Letters for a new roll of the same kind.
export function seedFrom(roll, length = 6) {
	return Array.from({ length }, () => LETTERS[Math.floor(roll() * 36)]).join('');
}

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
	const t = clamp((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};

// Uneven ground: value noise in up to three dimensions, 0 to 1, for building models.
export function noiseOf(roll) {
	const table = Float32Array.from({ length: 4096 }, roll);
	const at = (x, y, z) => table[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095];
	const one = (x, y, z) => {
		const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
		let [fx, fy, fz] = [x - ix, y - iy, z - iz];
		fx *= fx * (3 - 2 * fx);
		fy *= fy * (3 - 2 * fy);
		fz *= fz * (3 - 2 * fz);
		const side = (k) => lerp(lerp(at(ix, iy, k), at(ix + 1, iy, k), fx), lerp(at(ix, iy + 1, k), at(ix + 1, iy + 1, k), fx), fy);
		return lerp(side(iz), side(iz + 1), fz);
	};
	const noise = (x, y = 0, z = 0, octaves = 1) => {
		let sum = 0;
		let a = 1;
		let all = 0;
		for (let o = 0; o < octaves; o++) {
			sum += a * one(x, y, z);
			all += a;
			a *= 0.5;
			x = x * 2.03 + 17.1;
			y = y * 2.03 + 5.3;
			z = z * 2.03 + 9.7;
		}
		return sum / all;
	};
	// Sharp crests, as worn stone has.
	noise.ridge = (x, y = 0, z = 0, octaves = 4) => {
		let sum = 0;
		let a = 0.5;
		let last = 1;
		for (let o = 0; o < octaves; o++) {
			const n = (1 - Math.abs(2 * one(x, y, z) - 1)) ** 2;
			sum += n * a * last;
			last = n;
			a *= 0.5;
			x = x * 2.07 + 3.7;
			y = y * 2.07 + 11.3;
			z = z * 2.07 + 1.9;
		}
		return sum;
	};
	return noise;
}
