// Models of machines: a fan, and cables.

import { Mesh, curve, BODY, SECOND, ACCENT, DARK, METAL } from '../mesh.js';
import { noiseOf } from '../dice.js';
import { made } from './built.js';

const ring = (m, n, r, fn) => {
	for (let i = 0; i < n; i++) m.with(() => fn(i, m.turn('y', (i / n) * Math.PI * 2).at(0, 0, r)));
};

// One fan, whole.
export function blades(roll, { face = false } = {}) {
	const m = new Mesh();
	const wheel = (r, n, wide, twist) => ring(m, n, 0, () => {
		m.sheet(18, 6, (u, v) => {
			const w = wide * Math.sin(Math.PI * (0.12 + 0.8 * u ** 0.8)) ** 0.7;
			const a = twist * (1 - 0.55 * u);
			return [(v - 0.5) * w * Math.cos(a), (v - 0.5) * w * Math.sin(a) - 0.05 * Math.sin(v * Math.PI) * wide, r * (0.16 + 0.84 * u)];
		}).next();
	});
	{
		m.with(() => {
			const r = 1;
			m.as(BODY);
			wheel(r, roll.int(13, 24), r * roll.between(0.28, 0.42), roll.between(0.5, 0.95));
			m.as(SECOND).lathe([[0, -0.2 * r], [0.16 * r, -0.18 * r], [0.2 * r, -0.05 * r], [0.2 * r, 0.06 * r], [0.15 * r, 0.16 * r], [0, 0.3 * r]], 44, { crease: 0.5 });
			m.as(METAL).lathe([[1.03, 0.16], [1.03, -0.5], [1.12, -0.56], [1.24, -0.4], [1.26, 0], [1.16, 0.26], [1.08, 0.27], [1.03, 0.16]], 110, { crease: 0.7 });
			m.as(DARK).with(() => m.at(0, -0.44, 0).cylinder(1.03, 0.02, 80));
			m.as(DARK);
			ring(m, 9, 0, () => m.at(0, -0.34, 0.6).box(0.03, 0.16, 0.9));
		});
	}
	return { mesh: m, made: made('gloss', { second: 'smooth' }), frame: { center: [0, 0, 0], radius: 1.05 } };
}
blades.look = (roll, format) => (format === 'face' ? { yaw: 0, pitch: 0.2 + roll.between(-0.04, 0.03), roll: roll(), fov: 24, zoom: 0.95 } : { yaw: roll(), pitch: roll.between(0.08, 0.2), roll: roll.pick([0.25, -0.2, 0.1, roll.between(-0.12, 0.12)]), fov: roll.pick([18, 30]), zoom: roll.between(0.7, 1), x: roll.between(-0.15, 0.15), y: roll.between(-0.1, 0.1) });

// Cables, many, from somewhere to somewhere.
export function cables(roll) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const n = roll.int(18, 46);
	const bundles = roll.int(2, 4);
	const ways = Array.from({ length: bundles }, () => {
		const a = roll() * 6.3;
		const b = a + roll.between(1.8, 4.2);
		return [[Math.cos(a) * 2, Math.sin(a) * 2, roll.between(-0.5, 0.5)], [roll.between(-0.5, 0.5), roll.between(-0.5, 0.5), roll.between(-0.3, 0.3)], [roll.between(-0.5, 0.5), roll.between(-0.5, 0.5), roll.between(-0.3, 0.3)], [Math.cos(b) * 2, Math.sin(b) * 2, roll.between(-0.5, 0.5)]];
	});
	for (let i = 0; i < n; i++) {
		const k = i * 1.7;
		const loose = roll.between(0.1, 0.5);
		const line = ways[i % bundles].map((p, j) => p.map((v, a) => v + (noise(k + j * 2.3, a * 5.1) - 0.5) * loose * 2));
		if (roll.chance(0.25)) {
			const c = line[1];
			const r = roll.between(0.15, 0.4);
			line.splice(2, 0, ...[0, 1, 2, 3].map((q) => [c[0] + r * Math.cos(q * 1.571 + k), c[1] + r * Math.sin(q * 1.571 + k), c[2] + q * 0.05]));
		}
		m.as(i % 9 === 4 ? ACCENT : i % 3 === 1 ? SECOND : i % 5 === 2 ? DARK : BODY).tube(curve(line, 16), roll.pick([0.012, 0.02, 0.03, 0.045]), 10);
	}
	return { mesh: m, made: made('gloss', { second: 'smooth' }), frame: { center: [0, 0, 0], radius: 1 } };
}
cables.look = (roll) => ({ yaw: roll.between(-0.12, 0.12), pitch: roll.between(-0.1, 0.1), fov: roll.pick([20, 40]), zoom: roll.between(0.8, 1.3), depth: [1.8, 1.8] });

