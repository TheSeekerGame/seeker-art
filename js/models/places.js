// Models of places far off: bridges, moons, the sea, ice.

import { Mesh, vec, BODY, SECOND, ACCENT, DARK, METAL, LAMP } from '../mesh.js';
import { noiseOf, lerp, smooth } from '../dice.js';
import { made } from './built.js';

const { add } = vec;
const PI = Math.PI;

// Water with waves that lean a little; `f(x, z)` is how high it stands.
export function waves(roll, tall) {
	const all = Array.from({ length: 7 }, (_, i) => [roll.between(-0.7, 0.7), 2.2 * 1.55 ** i, tall * 0.5 * 0.56 ** i, roll() * 6]);
	return (x, z) => all.reduce((s, [a, k, h, off]) => s + h * (1 - Math.abs(Math.sin((x * Math.sin(a) + z * Math.cos(a)) * k * 0.5 + off))) ** 1.3, 0) - tall * 0.4;
}
// As far as one can see, its points closer where the picture is.
export const water = (m, f, wide, material = BODY, low = 0) => m.as(material).sheet(wide > 8 ? 280 : 220, 200, (u, v) => {
	const [a, b] = [u * 2 - 1, v * 2 - 1];
	const [x, z] = [(wide * 0.5 * a + 15 * a ** 5) , -0.5 - (2.4 * b + 13 * b ** 5)];
	return [x, f(x, z) * smooth(16, 5, Math.hypot(x, z)) + low, z];
});

// --- Bridges -------------------------------------------------------------------------------

export function bridge(roll, { wide = false } = {}) {
	const m = new Mesh();
	const long = wide ? 12 : 7;
	const kind = roll.pick(['hung', 'hung', 'broken']);
	const w = 0.34;
	if (kind === 'hung') {
		const gap = 2.6;
		const tall = roll.between(1.1, 1.7);
		m.as(BODY).box(long, 0.07, w, 0.01);
		for (let k = -3; k <= 3; k++) {
			const x = k * gap + 0.4;
			if (Math.abs(x) > long / 2 + 0.2) continue;
			for (const s of [-1, 1]) {
				m.as(BODY).with(() => m.at(x, tall / 2 - 0.5, s * w * 0.56).box(0.11, tall + 1, 0.07, 0.01));
				for (const side of [-1, 1]) {
					const sag = (t) => lerp(tall, 0.1, 1 - (1 - t) ** 2);
					m.as(SECOND).tube(Array.from({ length: 13 }, (_, i) => [x + (side * (i / 12) * gap) / 2, sag(i / 12), s * w * 0.56]), 0.015, 6);
					for (let i = 1; i < 13; i++) m.as(METAL).with(() => m.at(x + (side * (i / 13) * gap) / 2, sag(i / 13) / 2, s * w * 0.56).cylinder(0.004, sag(i / 13), 4));
				}
			}
			for (const y of [0.4, 0.75, 1]) m.as(BODY).with(() => m.at(x, tall * y - 0.03, 0).box(0.07, 0.07, w * 1.1, 0.01));
			m.as(LAMP).with(() => m.at(x, tall + 0.03, 0).sphere(0.022, 8));
		}
	} else {
		const gap = roll.between(0.8, 1.25);
		const tall = roll.between(0.7, 1.5);
		const n = Math.ceil(long / gap);
		const lost = kind === 'broken' ? roll.int(Math.floor(n * 0.4), Math.floor(n * 0.6)) : -1;
		const r = gap * 0.4;
		for (let i = 0; i < n; i++) {
			if (i === lost) continue;
			m.as(i % 2 ? BODY : SECOND).with(() => {
				m.at((i - (n - 1) / 2) * gap, 0, 0);
				const arc = Array.from({ length: 17 }, (_, k) => [r * Math.cos(PI - (k / 16) * PI), -0.14 - r + r * Math.sin((k / 16) * PI)]);
				m.slab([[-gap / 2, 0], [-gap / 2, -tall], [-r, -tall], ...arc, [r, -tall], [gap / 2, -tall], [gap / 2, 0]], w, 0.008);
			});
		}
		for (const s of [-1, 1]) {
			const [from, to] = [-long / 2, lost < 0 ? long / 2 : (lost - n / 2) * gap - 0.02];
			m.as(SECOND).with(() => m.at((from + to) / 2, 0.05, s * w * 0.5).box(to - from, 0.11, 0.04, 0.008));
			if (lost >= 0) m.with(() => m.at((long / 2 + (lost + 1 - n / 2) * gap) / 2, 0.05, s * w * 0.5).box(long / 2 - (lost + 1 - n / 2) * gap, 0.11, 0.04, 0.008));
		}
	}
	const f = waves(roll, 0.05);
	water(m, f, 8, DARK, -0.95);
	return { mesh: m, made: made('concrete', { second: 'concrete', dark: 'gloss' }), frame: { center: [0, 0.1, 0], radius: 1.5 } };
}
bridge.look = (roll) => ({ yaw: roll.sign() * roll.between(0.06, 0.2), pitch: roll.between(0.005, 0.06), fov: roll.pick([22, 36, 50]), zoom: roll.between(0.9, 1.4), y: roll.between(-0.2, 0.1), depth: [2.2, 4] });

// --- Moons ------------------------------------------------------------------------------------------

export function moon(roll, { face = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const pits = Array.from({ length: roll.int(26, 70) }, () => [vec.unit([roll() - 0.5, roll() - 0.5, roll() - 0.5]), 0.05 + 0.3 * roll() ** 3]);
	const ball = (rows, k) => (n) => {
		let h = (noise(n[0] * 1.6 + k, n[1] * 1.6, n[2] * 1.6, 5) - 0.5) * 0.06;
		for (const [c, r] of pits) {
			const d = Math.acos(Math.min(1, vec.dot(n, c))) / r;
			if (d < 1.5) h += r * (d < 1 ? -0.17 * (1 - d * d) + 0.05 * d ** 4 : 0.05 * smooth(1.5, 1, d));
		}
		return 1 + h;
	};
	const kind = face ? 'one' : roll.pick(['one', 'one', 'split']);
	if (kind === 'one') m.as(BODY).sphere(1, 130, { shape: ball(130, 0) });
	else {
		// Opened like a fruit: shells inside each other, and something that glows.
		const a = roll.between(0.9, 1.5);
		m.turn('y', roll.sign() * roll.between(0.8, 1.3)).turn('x', roll.between(-0.4, 0.4));
		[1, 0.82, 0.6].forEach((r, i) => {
			m.as([BODY, SECOND, DARK][i]).sheet(70, 120, (u, v) => {
				const [t, b] = [u * PI, lerp(a * (1 + i * 0.14), 2 * PI - a * (1 + i * 0.14), v)];
				const n = [Math.sin(t) * Math.sin(b), Math.cos(t), Math.sin(t) * Math.cos(b)];
				const q = r * (i ? 1 + 0.02 * noise(n[0] * 5, n[1] * 5, n[2] * 5, 2) : ball(70, 0)(n));
				return [n[0] * q, n[1] * q, n[2] * q];
			});
		});
		m.as(roll.chance(0.6) ? LAMP : ACCENT).sphere(0.3, 30);
	}
	return { mesh: m, made: made('stone', { second: 'stone', accent: 'stone', dark: 'stone' }) };
}
moon.look = (roll, format) => ({ yaw: roll.between(-0.06, 0.06), pitch: roll.between(-0.06, 0.06), roll: roll(), fov: roll.pick([14, 30]), zoom: format === 'face' ? 1.2 : roll.pick([roll.between(0.7, 1), roll.between(1, 2.4)]), x: format === 'face' ? 0 : roll.between(-0.5, 0.5), y: format === 'face' ? 0 : roll.between(-0.4, 0.4) });

// --- The sea -----------------------------------------------------------------------------------------------------

export function sea(roll, { wide = false } = {}) {
	const m = new Mesh();
	const f = waves(roll, roll.between(0.14, 0.5));
	water(m, f, wide ? 13 : 7);
	const what = roll.pick(['none', 'none', 'posts']);
	if (what === 'posts') for (let i = 0, n = roll.int(4, 9); i < n; i++) {
		const [x, z] = [-0.7 + i * 0.16, 0.7 - i * 0.42];
		m.as(DARK).with(() => m.at(x, f(x, z) + 0.05, z).turn('z', roll.between(-0.08, 0.08)).cylinder(0.035, roll.between(0.4, 0.8), 12));
	}
	return { mesh: m, made: made(roll.pick(['gloss', 'gloss', 'chrome', 'smooth']), { dark: 'matte', accent: 'paint', second: 'concrete' }), frame: { center: [0, 0.05, -0.5], radius: 1.15 } };
}
sea.look = (roll) => ({ yaw: roll.between(-0.06, 0.06), pitch: roll.between(0.015, 0.12), roll: roll.chance(0.3) ? roll.between(-0.03, 0.03) : 0, fov: roll.pick([24, 38]), zoom: roll.between(0.95, 1.4), x: 0, y: -roll.between(0, 0.35), depth: [1.9, 3.2] });

// --- Ice ------------------------------------------------------------------------------------------------------------

export function ice(roll, { face = false, wide = false } = {}) {
	const m = new Mesh();
	const big = face ? 1 : roll.int(1, 3);
	// A solid between planes: each of its faces is cut by all the others.
	const chunk = (r, tall) => {
		const planes = [...Array.from({ length: roll.int(9, 15) }, () => [vec.unit([roll() - 0.5, (roll() - 0.5) * 0.8, roll() - 0.5]), r * roll.between(0.6, 1)]), [[0, -1, 0], r * 0.7], [vec.unit([roll() - 0.5, 1, roll() - 0.5]), r * roll.between(0.7, 1)]];
		for (const [n, d] of planes) {
			const a = vec.unit(vec.cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
			const b = vec.cross(n, a);
			let face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => add(vec.times(n, d), add(vec.times(a, u * r * 4), vec.times(b, v * r * 4))));
			for (const [k, e] of planes) {
				if (k === n) continue;
				face = face.flatMap((p, q) => {
					const s = face[(q + 1) % face.length];
					const [f, g] = [vec.dot(p, k) - e, vec.dot(s, k) - e];
					return [...(f <= 0 ? [p] : []), ...(f < 0 !== g < 0 ? [add(p, vec.times(vec.sub(s, p), f / (f - g)))] : [])];
				});
				if (face.length < 3) break;
			}
			if (face.length > 2) m.flat(face.map(([x, y, z]) => [x, y * tall, z]));
		}
	};
	const berg = (r, tall) => {
		for (let k = 0, n = r > 0.25 ? roll.int(2, 6) : 1; k < n; k++) m.with(() => {
			if (k) m.at(roll.between(-0.9, 0.9) * r, -r * 0.1, roll.between(-0.5, 0.5) * r).turn('z', roll.between(-0.5, 0.5));
			chunk(r * (k ? roll.between(0.4, 0.8) : 1), tall * (k ? roll.between(0.9, 1.9) : 1));
		});
	};
	for (let i = 0; i < big; i++) m.as(i === 1 ? SECOND : BODY).with(() => {
		if (i) m.at(roll.sign() * roll.between(0.8, 1.5), 0, -roll.between(0.3, 1.4));
		m.turn('z', roll.between(-0.3, 0.3));
		berg(i ? roll.between(0.3, 0.6) : 0.75, roll.between(0.9, 1.7));
	});
	for (let i = 0; i < 16; i++) m.as(i % 5 === 2 ? ACCENT : i % 2 ? SECOND : BODY).with(() => (m.at(roll.between(-1.8, 1.8) * (wide ? 2 : 1), 0, roll.between(-2, 1.2)), berg(roll.between(0.03, 0.14), roll.between(0.5, 1))));
	const f = waves(roll, 0.03);
	water(m, f, wide ? 14 : 8, DARK);
	return { mesh: m, made: made(roll.pick(['smooth', 'gloss', 'smooth']), { dark: 'gloss', accent: 'gloss' }), frame: { center: [0, 0.35, 0], radius: 1.15 } };
}
ice.look = (roll, format) => ({ yaw: roll.between(-0.08, 0.08), pitch: roll.between(0.01, 0.1), fov: roll.pick([18, 34]), zoom: format === 'face' ? 1.05 : roll.between(0.65, 1.25), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: -roll.between(0, 0.2), depth: [1.8, 3.2] });
