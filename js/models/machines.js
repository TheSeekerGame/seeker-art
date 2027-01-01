// Models of machines: lenses, hoses, craft, blades, loudspeakers, cables, things put
// together from spare parts.

import { Mesh, curve, vec, BODY, SECOND, ACCENT, DARK, METAL, GLASS, LAMP } from '../mesh.js';
import { noiseOf } from '../dice.js';
import { made } from './built.js';

const ring = (m, n, r, fn) => {
	for (let i = 0; i < n; i++) m.with(() => fn(i, m.turn('y', (i / n) * Math.PI * 2).at(0, 0, r)));
};

// Parts that sit on one axis. Each draws itself around y and returns how long it is.
const PARTS = {
	barrel(m, roll, r) {
		const h = roll.between(0.25, 0.6) * r;
		const n = roll.int(28, 60);
		m.as(BODY).lathe([[r * 0.7, -h], [r * 0.94, -h], [r, -h * 0.9], [r, -h * 0.62], [r * 0.95, -h * 0.58], [r * 0.95, h * 0.58], [r, h * 0.62], [r, h * 0.9], [r * 0.94, h], [r * 0.7, h], [r * 0.7, -h]], 64, { crease: 0.3 });
		m.next();
		ring(m, n, r * 0.97, () => m.box((r * 3) / n, h * 1.12, r * 0.05, 0.004));
		return h * 2;
	},
	lens(m, roll, r) {
		const t = roll.between(0.12, 0.3) * r;
		m.as(GLASS).lathe(Array.from({ length: 15 }, (_, i) => [r * 0.8 * Math.sin(((i / 14) * Math.PI) / 2), -t * Math.cos(((i / 14) * Math.PI) / 2)]), 56, { crease: 2 });
		m.as(GLASS).lathe(Array.from({ length: 15 }, (_, i) => [r * 0.8 * Math.cos(((i / 14) * Math.PI) / 2), t * 0.5 * Math.sin(((i / 14) * Math.PI) / 2)]), 56, { crease: 2 });
		m.as(roll.chance(0.4) ? ACCENT : METAL).pipe(r * 0.9, r * 0.14, r * 0.12);
		return r * 0.3 + t;
	},
	coil(m, roll, r) {
		const n = roll.int(4, 8);
		const s = r * 0.16;
		m.as(DARK).cylinder(r * 0.5, n * s, 40);
		m.as(ACCENT);
		for (let i = 0; i < n; i++) m.with(() => m.at(0, (i - (n - 1) / 2) * s, 0).torus(r * 0.68, s * 0.46, 60, 12));
		return n * s;
	},
	fins(m, roll, r) {
		const n = roll.int(4, 9);
		const s = r * 0.11;
		m.as(DARK).cylinder(r * 0.55, n * s, 40);
		for (let i = 0; i < n; i++) m.as(METAL).with(() => m.at(0, (i - (n - 1) / 2) * s, 0).cylinder(r * (i % 2 ? 0.96 : 0.9), s * 0.34, 56, s * 0.06));
		return n * s;
	},
	gear(m, roll, r) {
		const n = roll.int(12, 30);
		const h = r * roll.between(0.1, 0.2);
		m.as(SECOND).lathe([[r * 0.22, -h], [r * 0.8, -h], [r * 0.84, -h * 0.8], [r * 0.84, h * 0.8], [r * 0.8, h], [r * 0.22, h], [r * 0.22, -h]], 60, { crease: 0.3 });
		ring(m, n, r * 0.88, () => m.box(((r * 5) / n) * 0.55, h * 1.7, r * 0.16, 0.008));
		if (roll.chance(0.7)) ring(m.as(DARK), roll.int(4, 7), r * 0.52, () => m.cylinder(r * 0.11, h * 2.08, 20));
		return h * 2;
	},
	plate(m, roll, r) {
		const h = r * 0.06;
		m.as(roll.chance(0.3) ? ACCENT : BODY).cylinder(r * 0.98, h, 64, h * 0.3);
		ring(m.as(METAL), roll.int(3, 8), r * 0.8, () => m.cylinder(r * 0.055, h * 2, 6));
		m.as(DARK).cylinder(r * roll.between(0.25, 0.6), h * 1.3, 40);
		for (let k = 0; k < 2; k++) m.as(SECOND).with(() => m.at(0, h * 0.5, 0).torus(r * roll.between(0.3, 0.7), r * 0.018, 60, 8));
		return h * 1.5;
	},
	cone(m, roll, r) {
		const h = r * roll.between(0.5, 0.9);
		const b = r * roll.between(0.3, 0.5);
		m.as(SECOND).lathe([[b, -h / 2], [r * 0.94, h / 2 - 0.03], [r * 0.98, h / 2], [r * 0.9, h / 2], [b * 0.85, -h / 2 + 0.02], [b * 0.85, -h / 2]], 64, { crease: 0.4 });
		m.as(DARK).with(() => m.at(0, -h / 2, 0).cylinder(b * 1.05, r * 0.12, 40, 0.01));
		return h;
	},
	rods(m, roll, r) {
		const h = r * roll.between(0.5, 1);
		ring(m.as(METAL), roll.int(3, 8), r * 0.72, () => m.cylinder(r * 0.045, h, 12));
		for (const s of [-1, 1]) m.as(BODY).with(() => m.at(0, (s * h) / 2, 0).pipe(r * 0.86, r * 0.07, r * 0.3));
		return h;
	},
	lamp(m, roll, r) {
		m.as(DARK).pipe(r * 0.8, r * 0.3, r * 0.14);
		m.as(LAMP).cylinder(r * 0.64, r * 0.1, 48);
		return r * 0.3;
	},
	dome(m, roll, r) {
		const s = roll.sign();
		m.as(BODY).lathe(Array.from({ length: 16 }, (_, i) => [r * 0.9 * Math.cos((i / 15) * Math.PI * 0.5), s * r * 0.55 * Math.sin((i / 15) * Math.PI * 0.5)]), 64, { crease: 2 });
		m.as(METAL).torus(r * 0.9, r * 0.04, 64, 10);
		if (roll.chance(0.5)) ring(m.as(DARK), roll.int(6, 14), r * 0.62, () => m.at(0, s * r * 0.36, 0).sphere(r * 0.06, 8));
		return r * 0.5;
	},
	hub(m, roll, r) {
		const h = r * roll.between(0.5, 0.9);
		const b = r * 0.5;
		m.as(DARK).lathe([[0, -h / 2], [b * 0.7, -h / 2], [b, -h / 2 + b * 0.2], [b, -h * 0.1], [b * 0.8, -h * 0.06], [b * 0.8, h * 0.1], [b, h * 0.14], [b, h / 2 - b * 0.1], [b * 0.8, h / 2], [0, h / 2]], 48, { crease: 0.3 });
		return h;
	},
};

// A machine taken apart along its axis.
export function stack(roll, { face = false } = {}) {
	const m = new Mesh();
	const gap = face ? 0.03 : roll.pick([0.02, 0.08, 0.16, 0.26]);
	const n = roll.int(face ? 3 : 5, face ? 5 : 9);
	const order = roll.shuffle(Object.keys(PARTS));
	let y = 0;
	let size = roll.between(0.5, 0.8);
	for (let i = 0; i < n; i++) {
		// Drawn where the pen is, then moved by half of its length, which is known only then.
		const from = m.count;
		const h = PARTS[order[i % order.length]](m, roll, size);
		m.shift(from, 0, y + h / 2, 0);
		y += h + gap * roll.between(0.6, 1.5);
		size = Math.max(0.3, Math.min(0.95, size * roll.pick([0.6, 0.8, 0.95, 1.05, 1.3, 1.5])));
	}
	if (gap > 0.05) m.as(METAL).with(() => m.at(0, y / 2, 0).cylinder(0.025, y * 1.12, 10));
	return { mesh: m, made: made('smooth', { accent: 'gloss' }) };
}
stack.look = (roll, format) => (format === 'face' ? { yaw: roll.between(-0.06, 0.06), pitch: roll.between(0.13, 0.22), roll: roll(), fov: 26, zoom: 1.15 } : { yaw: roll(), pitch: roll.between(0.04, 0.16) * roll.sign(), roll: roll.pick([0.25, 0.25, 0.14, -0.13, 0.09, 0]), fov: roll.pick([10, 22, 34]), zoom: roll.between(0.85, 1.3), x: roll.between(-0.12, 0.12) });

// Hoses, with the metal and plates they go through.
export function hoses(roll) {
	const m = new Mesh();
	const n = roll.int(4, 11);
	const way = roll.pick(['fall', 'fan', 'loop', 'fall']);
	const thick = roll.between(0.09, 0.22);
	for (let i = 0; i < n; i++) {
		const t = n > 1 ? i / (n - 1) - 0.5 : 0;
		const r = thick * roll.pick([0.35, 0.6, 1, 1]);
		const z = roll.between(-0.35, 0.35);
		let line;
		if (way === 'fall') line = [[t * 0.9, 2, z], [t * 0.95, 0.9, z], [t * 1.1 + roll.between(-0.2, 0.2), 0.2, z + 0.1], [t * 1.5 + roll.between(0, 0.5), -0.5, z * 1.3], [t * 2 + 0.7, -1.1, z], [t * 2.4 + 1.2, -2, z]];
		else if (way === 'fan') line = [[-2, t * 0.5, z], [-1, t * 0.5, z], [-0.2, t * 0.8, z], [0.5, t * 1.8, z * 2], [1.2, t * 3.2, z], [2.2, t * 4, z]];
		else {
			const a = roll() * 6.3;
			line = Array.from({ length: 9 }, (_, k) => [Math.cos(a + k * 0.9) * (0.5 + 0.06 * k + Math.abs(t) * 0.5), Math.sin(a + k * 0.9) * (0.5 + 0.06 * k) + t * 0.5, -0.5 + k * 0.13 + z * 0.4]);
			line.push([2 * roll.sign(), roll.between(-1, 1), 0.6]);
		}
		const path = curve(line, 12);
		m.as(roll.chance(0.2) ? DARK : roll.chance(0.25) ? SECOND : BODY);
		if (roll.chance(0.3)) {
			const turns = Math.round(70 / (r * 10 + 0.6));
			m.tube(curve(line, 34), (u) => r * (1 + 0.09 * Math.sign(Math.sin(u * turns * 12.566))), 18);
		} else m.tube(path, r, 22);
		// Where it is held.
		for (let k = 0, all = roll.int(0, 2); k < all; k++) {
			const at = roll.int(8, path.length - 9);
			const d = vec.sub(path[at + 1], path[at]);
			m.as(roll.chance(0.3) ? ACCENT : METAL).with(() => m.at(...path[at]).aim(d).lathe([[r * 1.02, -r], [r * 1.25, -r], [r * 1.32, -r * 0.9], [r * 1.32, -r * 0.3], [r * 1.18, -r * 0.24], [r * 1.18, r * 0.24], [r * 1.32, r * 0.3], [r * 1.32, r * 0.9], [r * 1.25, r], [r * 1.02, r]], 32, { crease: 0.3 }));
		}
	}
	// Plates with rounded corners behind and before.
	for (let k = 0, all = roll.int(1, 3); k < all; k++) {
		const [w, h] = [roll.between(0.5, 1.3), roll.between(0.3, 1)];
		const c = Math.min(w, h) * 0.25;
		const cut = roll.chance(0.5);
		const outline = [[-w + c, -h], [w - c, -h], [w, -h + c], [w, cut ? 0 : h - c], [cut ? w * 0.3 : w - c, cut ? h * 0.2 : h], ...(cut ? [[w * 0.2, h]] : []), [-w + c, h], [-w, h - c], [-w, -h + c]];
		m.as(k ? SECOND : BODY).with(() => {
			m.at(roll.between(-0.7, 0.7), roll.between(-0.7, 0.9), k === 1 ? 0.5 : -0.5).turn('z', roll.pick([0, 0, 0.785, 1.571])).slab(outline, 0.06, 0.012);
			for (const [x, y] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8]]) m.as(METAL).with(() => m.at(x * w, y * h, 0.03).turn('x', Math.PI / 2).cylinder(0.05, 0.05, 20, 0.01));
		});
	}
	return { mesh: m, made: made('gloss', { metal: 'chrome' }), frame: { center: [0, 0, 0], radius: 1.05 } };
}
hoses.look = (roll) => ({ yaw: roll.between(-0.1, 0.1), pitch: roll.between(-0.06, 0.1), roll: roll.chance(0.5) ? roll.between(-0.12, 0.12) : 0, fov: roll.pick([14, 28, 40]), zoom: roll.between(0.85, 1.35), x: roll.between(-0.3, 0.3), depth: [1.6, 1.8] });

// Something that flies, or waits under water.
export function craft(roll) {
	const m = new Mesh();
	const kind = roll.pick(['saucer', 'probe', 'pod', 'saucer', 'station']);
	const plates = (r, y, n, w, h) => ring(m, n, r, () => {
		if (roll.chance(0.75)) m.as(roll.chance(0.15) ? DARK : SECOND).at(0, y, 0).box(w * roll.between(0.5, 1), h * roll.between(0.5, 1), 0.05, 0.008);
	});
	if (kind === 'saucer') {
		const flat = roll.between(0.1, 0.26);
		const low = roll.between(0.15, 0.45);
		m.as(BODY).lathe([[0, -low], [0.24, -low], [0.27, -low + 0.03], [0.34, -low * 0.6], [1, -0.03], [1.03, 0], [1, 0.03], [0.5, flat], [0.42, flat + 0.03], [0, flat + 0.03]], 96, { crease: 0.35 });
		m.as(LAMP).with(() => m.at(0, -low - 0.01, 0).cylinder(0.2, 0.03, 40));
		let y = flat;
		let r = roll.between(0.26, 0.4);
		for (let k = 0, all = roll.int(1, 4); k < all; k++) {
			const h = roll.between(0.1, 0.32);
			m.as(k % 2 ? SECOND : DARK).with(() => m.at(0, y + h / 2, 0).cylinder(r, h, 48, 0.015));
			if (k === 0) m.as(ACCENT).with(() => m.at(0, y + 0.02, 0).torus(r * 1.04, 0.02, 60, 10));
			plates(r, y + h / 2, roll.int(6, 12), 0.13, h * 0.8);
			y += h;
			r *= roll.between(0.6, 0.95);
		}
		if (roll.chance(0.6)) m.as(METAL).with(() => m.at(0, y + 0.2, 0).cylinder(0.012, 0.5, 8));
		for (let k = 0, n = roll.pick([0, 2, 3, 4]); k < n; k++) m.as(DARK).with(() => m.turn('y', (k / n) * 6.283).at(0, 0.16, 0.66).turn('x', roll.between(-0.5, 0.3)).box(0.05, 0.34, 0.13, 0.02));
	} else if (kind === 'probe') {
		m.as(BODY).lathe([[0, -0.8], [0.1, -0.78], [0.24, -0.6], [0.3, -0.3], [0.3, 0.1], [0.26, 0.14], [0.26, 0.3], [0.3, 0.34], [0.3, 0.5], [0.16, 0.66], [0.16, 0.8], [0, 0.82]], 64, { crease: 0.5 });
		m.as(ACCENT).with(() => m.at(0, 0.22, 0).torus(0.28, 0.025, 56, 10));
		plates(0.3, -0.1, 8, 0.15, 0.28);
		for (const s of [-1, 1]) {
			m.as(METAL).tube([[0, 0, 0], [s * 0.6, 0, 0]], 0.018, 8);
			for (let k = 0; k < 3; k++) m.as(k % 2 ? DARK : SECOND).with(() => m.at(s * (0.62 + k * 0.33), 0, 0).turn('x', 0.35).box(0.3, 0.55, 0.014));
		}
		m.as(SECOND).with(() => m.at(0, 0.95, 0).lathe([[0, 0], [0.2, 0.04], [0.36, 0.16], [0.37, 0.16], [0.2, 0.01], [0, -0.05]], 48, { crease: 0.9 }));
		m.as(LAMP).with(() => m.at(0, -0.79, 0).sphere(0.05, 10));
	} else if (kind === 'pod') {
		m.as(BODY).sphere(0.62, 34);
		for (const a of [0, Math.PI / 2]) m.as(SECOND).with(() => m.turn('y', a).turn('x', Math.PI / 2).torus(0.625, 0.022, 72, 8));
		m.as(DARK).with(() => m.at(0, 0, 0.5).turn('x', Math.PI / 2).pipe(0.33, 0.24, 0.07));
		m.as(roll.chance(0.5) ? LAMP : GLASS).with(() => m.at(0, 0, 0.56).turn('x', Math.PI / 2).cylinder(0.27, 0.08, 40));
		for (const s of [-1, 1]) {
			m.as(DARK).with(() => m.at(s * 0.68, -0.1, 0).turn('z', Math.PI / 2).cylinder(0.14, 0.16, 32, 0.02));
			m.as(METAL).with(() => m.at(s * 0.3, 0.42, 0.28).turn('z', -s * 0.5).pipe(0.07, 0.26, 0.02, 24));
		}
		m.as(DARK).tube(curve([[0, -0.6, 0], [0.05, -1, -0.1], [-0.15, -1.6, 0], [0.1, -2.6, 0.2]], 12), 0.035, 12);
		for (let k = 0; k < 9; k++) m.as(METAL).with(() => m.turn('y', k * 0.698).at(0, -0.33, 0.53).turn('x', -0.5).box(0.07, 0.12, 0.03, 0.01));
		m.as(METAL).with(() => m.at(0, 0.66, 0).cylinder(0.12, 0.14, 24, 0.02));
	} else {
		for (let k = 0, rings = roll.int(1, 3); k < rings; k++) {
			const r = 0.95 - k * 0.3;
			m.with(() => {
				m.turn('x', k * 0.5).as(k ? SECOND : BODY).lathe([[r - 0.09, -0.07], [r, -0.08], [r + 0.03, -0.05], [r + 0.03, 0.05], [r, 0.08], [r - 0.09, 0.07], [r - 0.09, -0.07]], 96, { crease: 0.3 });
				plates(r + 0.03, 0, 26, 0.13, 0.1);
				for (let s = 0; s < 4; s++) m.as(METAL).with(() => m.turn('y', s * 1.571).at(0, 0, r / 2).box(0.03, 0.03, r));
			});
		}
		m.as(DARK).cylinder(0.16, 0.9, 40, 0.03);
		m.as(ACCENT).with(() => m.at(0, 0.3, 0).torus(0.17, 0.03, 40, 10));
		m.as(LAMP).with(() => m.at(0, -0.47, 0).sphere(0.07, 12));
	}
	return { mesh: m, made: made('smooth', { second: 'paint' }) };
}
craft.look = (roll) => ({ yaw: roll(), pitch: roll.pick([-1, 1, -1]) * roll.between(0.02, 0.09), roll: roll.chance(0.4) ? roll.between(-0.07, 0.07) : 0, fov: roll.pick([14, 30]), zoom: roll.between(0.95, 1.6), y: roll.between(-0.1, 0.25), x: roll.between(-0.2, 0.2) });

// Blades around shafts, too close to see whole.
export function blades(roll, { face = false } = {}) {
	const m = new Mesh();
	const wheel = (r, n, wide, twist) => ring(m, n, 0, () => {
		m.sheet(18, 6, (u, v) => {
			const w = wide * Math.sin(Math.PI * (0.12 + 0.8 * u ** 0.8)) ** 0.7;
			const a = twist * (1 - 0.55 * u);
			return [(v - 0.5) * w * Math.cos(a), (v - 0.5) * w * Math.sin(a) - 0.05 * Math.sin(v * Math.PI) * wide, r * (0.16 + 0.84 * u)];
		}).next();
	});
	const count = face ? 1 : roll.int(1, 3);
	for (let k = 0; k < count; k++) {
		m.with(() => {
			if (k) m.at(roll.between(-1.3, 1.3), roll.between(-1.1, 1.1), -0.5 * k).turn('x', roll.between(-0.5, 0.5)).turn('z', roll.between(-0.6, 0.6));
			const r = k ? roll.between(0.5, 0.9) : 1;
			m.as(BODY);
			wheel(r, face ? roll.int(5, 14) : roll.int(3, 9), r * roll.between(0.35, 0.75), roll.between(0.4, 0.95));
			m.as(SECOND).lathe([[0, -0.2 * r], [0.16 * r, -0.18 * r], [0.2 * r, -0.05 * r], [0.2 * r, 0.06 * r], [0.15 * r, 0.16 * r], [0, 0.3 * r]], 44, { crease: 0.5 });
			if (roll.chance(0.55)) m.as(DARK).with(() => m.at(0, -0.06, 0).pipe(r * 1.1, r * 0.34, r * 0.05, 80));
			m.as(roll.chance(0.5) ? ACCENT : METAL).with(() => m.at(0, -0.7 * r, 0).cylinder(0.11 * r, r, 30));
		});
	}
	for (let k = 0, all = face ? 0 : roll.int(0, 3); k < all; k++) m.as(k ? SECOND : BODY).with(() => m.at(roll.between(-1, 1), roll.between(-0.5, 0.5), roll.between(-1, 0.4)).turn('z', roll.between(0.6, 2.4)).turn('x', roll.between(-0.4, 0.4)).pipe(roll.between(0.16, 0.34), roll.between(0.7, 1.9), 0.035));
	return { mesh: m, made: made('gloss', { second: 'smooth' }), frame: { center: [0, 0, 0], radius: 1.05 } };
}
blades.look = (roll, format) => (format === 'face' ? { yaw: 0, pitch: 0.2 + roll.between(-0.04, 0.03), roll: roll(), fov: 24, zoom: 0.95 } : { yaw: roll(), pitch: roll.between(0.05, 0.22) * roll.sign(), roll: roll.between(-0.12, 0.12), fov: roll.pick([24, 44]), zoom: roll.between(0.9, 1.6), x: roll.between(-0.5, 0.5), y: roll.between(-0.4, 0.5) });

// Loudspeakers.
export function speakers(roll, { face = false } = {}) {
	const m = new Mesh();
	const driver = (r, lit) => {
		m.as(METAL).with(() => m.at(0, 0, 0.02).turn('x', Math.PI / 2).lathe([[r * 0.9, 0], [r * 1.06, 0], [r * 1.06, 0.03], [r * 0.97, 0.035], [r * 0.9, 0]], 64, { crease: 0.3 }));
		m.as(DARK).with(() => m.at(0, 0, 0.035).turn('x', Math.PI / 2).torus(r * 0.86, r * 0.075, 64, 14));
		m.as(SECOND).with(() => m.at(0, 0, 0.03).turn('x', Math.PI / 2).lathe([[r * 0.24, -r * 0.34], [r * 0.5, -r * 0.18], [r * 0.82, 0]], 64, { crease: 2 }));
		m.as(lit ? LAMP : ACCENT).with(() => m.at(0, 0, 0.03 - r * 0.34).turn('x', Math.PI / 2).lathe(Array.from({ length: 10 }, (_, i) => [r * 0.28 * Math.cos((i / 9) * 1.571), r * 0.18 * Math.sin((i / 9) * 1.571)]), 40, { crease: 2 }));
		for (let k = 0; k < 8; k++) m.as(METAL).with(() => m.turn('z', (k / 8) * 6.283).at(r * 0.99, 0, 0.05).turn('x', Math.PI / 2).cylinder(r * 0.03, 0.02, 6));
	};
	// A cabinet whose front is open where the driver sits.
	const cabinet = (holes) => {
		m.with(() => m.at(0, 0, -0.55).box(1, 1, 0.3, 0.03));
		for (const s of [-1, 1]) {
			m.with(() => m.at(s * 0.485, 0, -0.2).box(0.03, 1, 0.4, 0.008));
			m.with(() => m.at(0, s * 0.485, -0.2).box(1, 0.03, 0.4, 0.008));
		}
		for (const [x, y, r, w] of holes) m.with(() => plateWithHole(m.at(x, y, 0), w, r));
	};
	if (face) {
		const r = roll.between(0.78, 0.95);
		m.as(BODY);
		plateWithHole(m, 2.6, r * 0.95);
		driver(r, roll.chance(0.3));
		return { mesh: m, made: made('matte', { second: 'paper' }), frame: { center: [0, 0, 0], radius: 1 } };
	}
	const [nx, ny] = roll.pick([[1, 2], [2, 3], [3, 3], [2, 2], [4, 3]]);
	for (let i = 0; i < nx; i++) {
		for (let j = 0; j < ny; j++) {
			if (nx * ny > 4 && roll.chance(0.07)) continue;
			m.with(() => {
				m.at((i - (nx - 1) / 2) * 1.04, (j - (ny - 1) / 2) * 1.04, roll.between(-0.1, 0.1)).turn('y', roll.between(-0.03, 0.03));
				m.as(roll.chance(0.12) ? SECOND : BODY);
				const kind = roll();
				if (kind < 0.6) {
					cabinet([[0, 0, 0.4, 1]]);
					driver(0.42, roll.chance(0.1));
				} else if (kind < 0.85) {
					const four = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]];
					cabinet(four.map(([x, y]) => [x, y, 0.19, 0.5]));
					for (const [x, y] of four) {
						m.with(() => {
							m.at(x, y, 0);
							driver(0.2, false);
						});
					}
				} else {
					m.with(() => m.at(0, 0, -0.35).box(1, 1, 0.7, 0.03));
					m.as(DARK).with(() => m.box(0.86, 0.34, 0.02));
					for (let k = 0; k < 7; k++) m.as(SECOND).with(() => m.at(-0.36 + k * 0.12, 0, 0.02).box(0.03, 0.34, 0.1, 0.005));
				}
				for (const [x, y] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) m.as(METAL).with(() => m.at(x, y, 0.005).turn('x', Math.PI / 2).cylinder(0.02, 0.015, 6));
			});
		}
	}
	return { mesh: m, made: made('paint', { second: 'paper' }) };
}
speakers.look = (roll, format) => (format === 'face' ? { yaw: roll.between(-0.04, 0.04), pitch: roll.between(-0.03, 0.05), fov: 30, zoom: 1.02 } : { yaw: roll.sign() * roll.between(0.02, 0.13), pitch: roll.between(-0.07, 0.07), roll: roll.chance(0.3) ? roll.between(-0.06, 0.06) : 0, fov: roll.between(20, 48), zoom: roll.between(1.1, 1.9), x: roll.between(-0.2, 0.2), y: roll.between(-0.2, 0.2) });

// A square `w` wide with a round hole.
function plateWithHole(m, w, r, around = 64) {
	const ids = [];
	for (let j = 0; j <= around; j++) {
		const a = (j / around) * Math.PI * 2;
		const [c, s] = [Math.cos(a), Math.sin(a)];
		const k = w / 2 / Math.max(Math.abs(c), Math.abs(s));
		ids.push([m.point(c * r, s * r, 0, 0, 0, 1), m.point(c * k, s * k, 0, 0, 0, 1)]);
	}
	for (let j = 0; j < around; j++) m.quad(ids[j][0], ids[j][1], ids[j + 1][1], ids[j + 1][0]);
}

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

// A mask, or a totem: spare parts, the same on both sides.
export function totem(roll, { face = false } = {}) {
	const m = new Mesh();
	const both = (fn) => {
		for (const s of [1, -1]) m.with(() => fn(m.scale(s, 1, 1)));
	};
	const levels = face ? 5 : roll.int(5, 9);
	let y = 0;
	for (let j = 0; j < levels; j++) {
		const h = roll.between(0.14, 0.42);
		const w = roll.between(0.2, 0.7) * (j === 0 || j === levels - 1 ? 0.6 : 1);
		m.with(() => {
			m.at(0, y + h / 2, 0);
			m.as(j % 2 ? SECOND : BODY).box(w, h * 0.98, roll.between(0.3, 0.6), 0.03);
			for (let k = 0, all = roll.int(5, 11); k < all; k++) {
				const [x, yy, r] = [roll.between(0.03, 0.46), roll.between(-0.5, 0.5) * h, roll.between(0.016, 0.1)];
				const mat = Number(roll.weigh({ [DARK]: 4, [METAL]: 3, [BODY]: 3, [SECOND]: 3, [ACCENT]: 0.35 }));
				const kind = roll();
				const turn = roll.pick([0, 0, 0.785, 0.4]);
				const long = roll.between(1.5, 7);
				const out = roll.between(0.2, 0.34);
				both(() => {
					m.as(mat).at(x, yy, out);
					if (kind < 0.3) m.turn('z', turn).box(r, r * long, r * 1.4, 0.012);
					else if (kind < 0.5) m.turn('x', Math.PI / 2).cylinder(r, r * 1.5, 28, 0.015);
					else if (kind < 0.65) m.turn('x', Math.PI / 2).pipe(r, r, r * 0.3, 32);
					else if (kind < 0.8) m.turn('z', -0.9 - turn).at(0, r * 3, -0.08).box(r * 0.3, r * 8, r * 0.3, 0.006);
					else m.tube(curve([[0, 0, 0], [0.12, 0.05 * long, 0.08], [0.2, 0.2, -0.05], [0.1, 0.3, -0.25]], 8), r * 0.25, 10);
				});
			}
			if (j !== Math.floor(levels / 2)) return;
			// Eyes.
			const [x, r] = [roll.between(0.09, 0.2), roll.between(0.025, 0.06)];
			const lit = roll.chance(0.6);
			both(() => {
				m.at(x, 0, 0.36).turn('x', Math.PI / 2);
				m.as(DARK).pipe(r * 1.5, 0.14, r * 0.45, 32);
				m.as(lit ? LAMP : GLASS).at(0, 0.02, 0).cylinder(r, 0.05, 28);
			});
		});
		y += h;
	}
	const [hornAt, hornTurn] = [roll.between(0.1, 0.3), roll.between(0, 0.6)];
	both(() => m.as(METAL).at(hornAt, y, 0).turn('z', -hornTurn).at(0, 0.25, 0).box(0.03, 0.55, 0.05, 0.01));
	if (roll.chance(0.25)) m.as(ACCENT).with(() => m.at(0, y * 0.5, -0.2).turn('x', Math.PI / 2).torus(y * 0.52, 0.02, 80, 8));
	return { mesh: m, made: made('paint', { second: 'smooth' }) };
}
totem.look = (roll, format) => ({ yaw: format === 'face' ? roll.pick([0, 0, 0.06, -0.06]) : roll.pick([0, 0, 0.09, -0.07]), pitch: roll.between(-0.05, 0.03), fov: 24, zoom: format === 'face' ? 1.12 : roll.between(0.82, 1.1) });
