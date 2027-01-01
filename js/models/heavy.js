// Models of what is too big: slabs, megastructures, silos, ramps, scaffolding, rigs, a
// machine nobody runs.

import { Mesh, curve, BODY, SECOND, ACCENT, DARK, METAL, LAMP, GROUND } from '../mesh.js';
import { noiseOf, lerp } from '../dice.js';
import { made } from './built.js';
import { waves, water } from './places.js';

const PI = Math.PI;
const floor = (m) => m.as(GROUND).with(() => m.at(0, -0.01, 0).box(60, 0.02, 60));

// Somebody, for the size of it.
export const somebody = (m, x, y, z, h = 0.09) => m.as(DARK).with(() => {
	m.at(x, y, z).scale(h);
	for (const s of [-1, 1]) m.tube([[s * 0.07, 0, 0], [s * 0.06, 0.25, 0], [s * 0.05, 0.5, 0]], 0.055, 6);
	m.tube([[0, 0.46, 0], [0, 0.66, 0], [0, 0.84, 0]], (t) => 0.1 + 0.03 * Math.sin(t * PI), 8, { flat: 0.6 });
	m.with(() => m.at(0, 0.94, 0).sphere(0.07, 8));
});
const beam = (m, a, b, r, around = 4) => m.tube([a, b], r, around);

// --- Slabs ------------------------------------------------------------------------------

export function slabs(roll, { wide = false } = {}) {
	const m = new Mesh();
	const kind = roll.pick(['cut', 'cut', 'pair', 'rows', 'hung']);
	const slab = (w, h, d, hole) => {
		m.as(BODY);
		if (!hole) return void m.with(() => m.at(0, h / 2, 0).box(w, h, d, 0.012));
		const [x, y, a, b] = hole;
		m.with(() => m.at(-w / 2 + (x - a / 2 + w / 2) / 2, h / 2, 0).box(x - a / 2 + w / 2, h, d, 0.008));
		m.with(() => m.at(w / 2 - (w / 2 - x - a / 2) / 2, h / 2, 0).box(w / 2 - x - a / 2, h, d, 0.008));
		m.with(() => m.at(x, (y - b / 2) / 2, 0).box(a, y - b / 2, d, 0.008));
		m.with(() => m.at(x, (h + y + b / 2) / 2, 0).box(a, h - y - b / 2, d, 0.008));
	};
	const lit = roll.chance(0.45);
	if (kind === 'cut') {
		const [w, h, d] = [roll.between(0.6, 1.5), roll.between(1.4, 2.6), roll.between(0.16, 0.6)];
		const hole = [roll.between(-0.2, 0.2) * w, roll.pick([0.28, 0.5, 0.7]) * h, w * roll.between(0.16, 0.5), h * roll.between(0.1, 0.4)];
		m.turn('z', roll.pick([0, 0, 0.05, -0.08]));
		slab(w, h, d, hole);
		if (lit) m.as(LAMP).with(() => m.at(hole[0], hole[1], -d * 0.4).box(hole[2], hole[3], 0.01));
	} else if (kind === 'pair') {
		const gap = roll.between(0.05, 0.22);
		for (const s of [-1, 1]) m.as(s < 0 ? BODY : SECOND).with(() => (m.at(s * (0.55 + gap / 2), 0, 0).turn('z', s * roll.between(-0.03, 0.05)), m.at(0, 1.1, 0).box(1.1, 2.2 + roll.between(-0.2, 0.3), roll.between(0.4, 1.2), 0.012)));
		if (lit) m.as(LAMP).with(() => m.at(0, 1.1, -0.9).box(0.5, 2.2, 0.01));
	} else if (kind === 'rows') {
		const n = roll.int(5, 11);
		for (let i = 0; i < n; i++) m.with(() => (m.at((i - (n - 1) / 2) * 0.32 * (wide ? 2 : 1), 0, -i * roll.between(0.1, 0.5) + 1).turn('y', 0.5), slab(0.9, roll.between(0.9, 2.4), 0.1)));
	} else {
		const [w, h, d] = [roll.between(0.9, 1.7), roll.between(0.5, 1.2), roll.between(0.7, 1.3)];
		m.as(BODY).with(() => m.at(0, 0.5 + h / 2, 0).turn('z', roll.pick([0, 0, 0.07])).box(w, h, d, 0.012));
		m.as(lit ? LAMP : DARK).with(() => m.at(0, 0.485, 0).box(w * 0.6, 0.01, d * 0.6));
	}
	if (roll.chance(0.6)) somebody(m, roll.between(-0.4, 0.4), 0, roll.between(0.6, 1), roll.between(0.1, 0.17));
	floor(m);
	return { mesh: m, made: made('concrete', { second: 'concrete', accent: 'paint', ground: 'earth' }), frame: { center: [0, 0.95, 0], radius: 1.35 } };
}
slabs.look = (roll) => ({ yaw: roll.between(-0.12, 0.12), pitch: roll.between(0.004, 0.05), fov: roll.pick([20, 36, 50]), zoom: roll.between(0.75, 1.35), x: roll.between(-0.25, 0.25), y: roll.between(-0.2, 0.05), depth: [1.8, 3.2] });

// --- A building with no end ------------------------------------------------------------------

export function mass(roll, { wide = false } = {}) {
	const m = new Mesh();
	const levels = roll.int(5, 9);
	const fine = roll.between(0.05, 0.11);
	let y = 0;
	let [x, z] = [0, 0];
	for (let i = 0; i < levels; i++) {
		const h = roll.between(0.16, 0.42);
		const [w, d] = [roll.between(0.9, 2.1) * (wide ? 1.7 : 1), roll.between(0.7, 1.4)];
		x = lerp(x, roll.between(-0.5, 0.5), 0.7);
		z = lerp(z, roll.between(-0.2, 0.35), 0.7);
		const open = roll.chance(0.55);
		m.with(() => {
			m.at(x, y + h / 2, z);
			if (!open) {
				m.as(i % 3 === 1 ? SECOND : BODY).box(w, h, d, 0.01);
				if (roll.chance(0.6)) for (let k = 0, n = Math.round(w / (fine * 2)); k < n; k++) m.as(roll.chance(0.05) ? LAMP : DARK).with(() => m.at(-w / 2 + (k + 0.5) * (w / n), 0, d / 2).box(fine * 0.8, h * 0.5, 0.012));
				return;
			}
			// Floors on a dark core, behind fins.
			m.as(DARK).box(w * 0.82, h, d * 0.78);
			for (const s of [-1, 1]) m.as(BODY).with(() => m.at(0, s * h * 0.46, 0).box(w, h * 0.14, d, 0.006));
			const n = Math.round(w / fine);
			m.as(BODY);
			for (let k = 0; k <= n; k++) m.with(() => m.at(-w / 2 + (k * w) / n, 0, d / 2 - 0.05).box(fine * 0.2, h * 0.82, 0.07));
			for (let k = 0; k <= n * 0.6; k++) for (const s of [-1, 1]) m.with(() => m.at(s * (w / 2 - 0.04), 0, -d / 2 + (k * d) / (n * 0.6)).box(0.06, h * 0.82, fine * 0.2));
			for (let k = 0; k < 3; k++) if (roll.chance(0.5)) m.as(LAMP).with(() => m.at(roll.between(-0.38, 0.38) * w, 0, d * 0.392).box(fine * 2, h * 0.4, 0.01));
		});
		y += h * 0.98;
	}
	for (let i = 0, n = roll.int(1, 3); i < n; i++) m.as(roll.chance(0.3) ? SECOND : BODY).with(() => m.at(roll.between(-0.8, 0.8), y * 0.5 * roll.between(0.9, 1.3), roll.between(-0.5, 0.1)).box(roll.between(0.12, 0.34), y * roll.between(1, 1.3), roll.between(0.2, 0.5), 0.01));
	if (roll.chance(0.4)) somebody(m, roll.between(-0.9, 0.9), 0, 1.1, 0.09);
	floor(m);
	return { mesh: m, made: made('concrete', { accent: 'paint' }), frame: { center: [0, y * 0.48, 0], radius: Math.max(1.1, y * 0.62) } };
}
mass.look = (roll) => ({ yaw: roll.between(-0.14, 0.14), pitch: roll.between(0.004, 0.03), fov: roll.pick([24, 40, 56]), zoom: roll.between(0.9, 1.6), x: roll.between(-0.2, 0.2), y: roll.between(-0.2, 0.1), depth: [1.6, 2.6] });

// --- Silos and cooling towers ------------------------------------------------------------------

export function silos(roll, { wide = false } = {}) {
	const m = new Mesh();
	const cooling = roll.chance(0.4);
	const n = cooling ? roll.int(1, wide ? 5 : 3) : roll.int(3, wide ? 11 : 7);
	if (cooling) {
		for (let i = 0; i < n; i++) m.with(() => {
			m.at((i - (n - 1) / 2) * 1.5 + (n > 1 ? roll.between(-0.1, 0.1) : 0), 0, -i * 0.9);
			const r = (t) => 0.66 * Math.sqrt(0.36 + 1.15 * (t - 0.72) ** 2 * 1.9);
			const line = Array.from({ length: 30 }, (_, k) => [r(k / 29), 0.16 + (k / 29) * 1.8]);
			m.as(BODY).lathe(line, 110, { crease: 2, wave: (a) => 1 + 0.004 * Math.cos(a * 55) });
			m.as(DARK).lathe(line.map(([x, y]) => [x * 0.97, y]), 60, { crease: 2 });
			m.as(SECOND).with(() => m.at(0, 1.96, 0).torus(r(1), 0.014, 90, 6));
			for (let k = 0; k < 28; k++) {
				const [a, b] = [(k / 28) * 2 * PI, ((k + 1) / 28) * 2 * PI];
				const [p, q] = [r(0) * 1.06, r(0)];
				m.as(SECOND);
				beam(m, [p * Math.cos(a), 0, p * Math.sin(a)], [q * Math.cos(b), 0.17, q * Math.sin(b)], 0.011);
				beam(m, [p * Math.cos(b), 0, p * Math.sin(b)], [q * Math.cos(a), 0.17, q * Math.sin(a)], 0.011);
			}
		});
	} else {
		const r = roll.between(0.26, 0.4);
		const h = roll.between(1.2, 2.1);
		const hoops = roll.int(5, 14);
		for (let i = 0; i < n; i++) m.with(() => {
			m.at((i - (n - 1) / 2) * r * 2.04, 0, i % 2 ? -0.06 : 0);
			const k = h * (i % 3 === 2 ? 0.94 : 1);
			m.as(i % 4 === 2 ? SECOND : BODY).cylinder(0.001, 0.001, 3);
			m.lathe([[r, 0], [r, k], [r * 0.3, k + r * 0.34], [0, k + r * 0.34]], 64, { crease: 0.3 });
			for (let j = 1; j < hoops; j++) m.as(SECOND).with(() => m.at(0, (j / hoops) * k, 0).torus(r, 0.007, 56, 5));
			m.as(METAL);
			for (const s of [-0.03, 0.03]) beam(m, [s, 0, r + 0.03], [s, k, r + 0.03], 0.004);
			for (let j = 0; j < k / 0.06; j++) beam(m, [-0.03, j * 0.06, r + 0.03], [0.03, j * 0.06, r + 0.03], 0.003, 3);
		});
		const top = h + r * 0.34;
		m.as(DARK).with(() => m.at(0, top + 0.1, 0).box(n * r * 2.04, 0.14, 0.2, 0.008));
		for (let i = 0; i < n * 2; i++) m.as(roll.chance(0.3) ? LAMP : METAL).with(() => m.at((i / (n * 2 - 1) - 0.5) * n * r * 2, top + 0.1, 0.102).box(0.05, 0.05, 0.005));
		if (roll.chance(0.7)) {
			const s = roll.sign();
			const e = s * n * r;
			m.as(SECOND);
			for (const z of [-0.07, 0.07]) beam(m, [e, top + 0.1, z], [e + s * 1.7, 0, z + 0.4], 0.016);
			for (let j = 0; j < 14; j++) beam(m, [e + (s * 1.7 * j) / 14, top + 0.1 - ((top + 0.1) * j) / 14, -0.07 + (0.4 * j) / 14], [e + (s * 1.7 * (j + 1)) / 14, top + 0.1 - ((top + 0.1) * (j + 1)) / 14, 0.07 + (0.4 * (j + 1)) / 14], 0.008);
		}
	}
	if (roll.chance(0.4)) somebody(m, roll.between(-0.7, 0.7), 0, 1, 0.08);
	floor(m);
	return { mesh: m, made: made('concrete', { second: 'paint', accent: 'paint' }), frame: { center: [0, 1, 0], radius: 1.45 } };
}
silos.look = (roll) => ({ yaw: roll.between(-0.13, 0.13), pitch: roll.between(0.004, 0.04), fov: roll.pick([18, 34, 48]), zoom: roll.between(0.75, 1.35), x: roll.between(-0.25, 0.25), y: roll.between(-0.15, 0.05), depth: [1.8, 3.4] });

// --- A ramp that goes down -----------------------------------------------------------------------

export function ramp(roll) {
	const m = new Mesh();
	const square = roll.pick([0, 0.55, 1]);
	const [inner, outer] = [roll.between(0.34, 0.62), 1.15];
	const fall = roll.between(0.3, 0.6);
	const turns = 6;
	const out = (a, r) => {
		const [c, s] = [Math.cos(a), Math.sin(a)];
		const k = lerp(1, Math.min(1.38, 1 / Math.max(Math.abs(c), Math.abs(s))), square);
		return [c * r * k, s * r * k];
	};
	const at = (t, r, up) => {
		const a = t * turns * 2 * PI;
		const [x, z] = out(a, r);
		return [x, -t * turns * fall + up, z];
	};
	const n = turns * 72;
	const thick = fall * 0.16;
	const rail = fall * roll.between(0.16, 0.34);
	m.as(BODY).sheet(n, 1, (u, v) => at(u, lerp(inner, outer, v), 0));
	m.as(SECOND).sheet(n, 1, (u, v) => at(u, lerp(inner, outer, v), -thick));
	m.as(BODY).sheet(n, 1, (u, v) => at(u, inner, lerp(-thick, rail, v)));
	m.sheet(n, 1, (u, v) => at(u, inner + 0.035, lerp(0, rail, v)));
	m.sheet(n, 1, (u, v) => at(u, inner + 0.035 * v, rail));
	m.as(DARK).sheet(96, 4, (u, v) => {
		const [x, z] = out(u * 2 * PI, outer + 0.02);
		return [x, lerp(0.5, -turns * fall - 0.4, v), z];
	});
	m.as(BODY);
	const posts = roll.pick([8, 12, 16]);
	for (let i = 0; i < posts; i++) {
		const [x, z] = out((i / posts) * 2 * PI, outer - 0.1);
		m.with(() => m.at(x, (-turns * fall) / 2, z).box(0.07, turns * fall, 0.07));
	}
	m.as(roll.chance(0.55) ? LAMP : DARK).with(() => m.at(0, -turns * fall - 0.3, 0).box(4, 0.01, 4));
	for (let i = 0, k = roll.int(0, 2); i < k; i++) {
		const t = roll.between(0.04, 0.3);
		somebody(m, ...at(t, lerp(inner, outer, 0.45), 0), fall * 0.36);
	}
	return { mesh: m, made: made('concrete', { second: 'concrete' }), frame: { center: [0, -0.7, 0], radius: 1.05 } };
}
ramp.look = (roll) => ({ yaw: roll(), pitch: roll.pick([0.24, 0.21, 0.19]), roll: roll.between(-0.1, 0.1), fov: roll.pick([40, 56]), zoom: roll.between(1, 1.35), x: roll.between(-0.15, 0.15), y: roll.between(-0.1, 0.1), depth: [1.4, 3.4] });

// --- Scaffolding ------------------------------------------------------------------------------------

export function scaffold(roll, { wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const s = roll.between(0.17, 0.26);
	const [nx, ny, nz] = [wide ? 20 : 9, Math.round(2.6 / s), 4];
	const full = roll.between(0.36, 0.5);
	const here = (i, j, k) => i >= 0 && k >= 0 && j >= 0 && i < nx && k < nz && j < ny && noise(i * 0.34, j * 0.22, k * 0.4, 2) > full * (0.7 + (0.55 * j) / ny);
	const at = (i, j, k) => [(i - nx / 2) * s, j * s, (k - nz / 2) * s];
	const core = roll.chance(0.6);
	for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k <= nz; k++) {
		const near = (a, b, c) => here(a, b, c);
		const p = at(i, j, k);
		m.as(j % 5 === 2 ? SECOND : BODY);
		if (near(i, j, k) || near(i - 1, j, k) || near(i, j, k - 1) || near(i - 1, j, k - 1)) beam(m, p, [p[0], p[1] + s, p[2]], 0.009);
		if (near(i, j, k) || near(i, j, k - 1)) beam(m, p, [p[0] + s, p[1], p[2]], 0.007);
		if (near(i, j, k) || near(i - 1, j, k)) beam(m, p, [p[0], p[1], p[2] + s], 0.007);
		if (!near(i, j, k)) continue;
		if (roll.chance(0.22)) m.as(METAL), beam(m, p, [p[0] + s, p[1] + s, p[2]], 0.005);
		if (roll.chance(0.2)) m.as(roll.chance(0.14) ? ACCENT : SECOND).with(() => m.at(p[0] + s / 2, p[1], p[2] + s / 2).box(s * 0.98, 0.014, s * 0.86));
		if (roll.chance(0.014)) m.as(LAMP).with(() => m.at(p[0] + s / 2, p[1] + s * 0.8, p[2] + s / 2).sphere(0.018, 8));
	}
	if (core) m.as(DARK).with(() => m.at(0, 1.1, 0).box(nx * s * 0.5, 2.2, nz * s * 0.45, 0.02));
	floor(m);
	return { mesh: m, made: made('paint', { second: 'matte', accent: 'paint', dark: 'concrete' }), frame: { center: [0, 1.15, 0], radius: 1.45 } };
}
scaffold.look = (roll) => ({ yaw: roll.between(-0.16, 0.16), pitch: roll.between(0.004, 0.04), fov: roll.pick([18, 34, 50]), zoom: roll.between(0.85, 1.7), x: roll.between(-0.2, 0.2), y: roll.between(-0.2, 0.15), depth: [1.5, 2.2] });

// --- A rig in the water ---------------------------------------------------------------------------------

export function rig(roll, { wide = false } = {}) {
	const m = new Mesh();
	const [w, d, h] = [roll.between(0.5, 0.75), roll.between(0.35, 0.5), roll.between(0.6, 1)];
	const lattice = (x, z, y0, y1, a, b, turns) => {
		for (let i = 0; i < turns; i++) {
			const [t, u] = [i / turns, (i + 1) / turns];
			const [r, q] = [lerp(a, b, t), lerp(a, b, u)];
			const [p, e] = [lerp(y0, y1, t), lerp(y0, y1, u)];
			for (let k = 0; k < 4; k++) {
				const c = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
				const [f, g] = [c[k], c[(k + 1) % 4]];
				beam(m, [x + f[0] * r, p, z + f[1] * r], [x + f[0] * q, e, z + f[1] * q], 0.009);
				beam(m, [x + f[0] * r, p, z + f[1] * r], [x + g[0] * q, e, z + g[1] * q], 0.005);
				beam(m, [x + f[0] * q, e, z + f[1] * q], [x + g[0] * q, e, z + g[1] * q], 0.005);
			}
		}
	};
	m.as(BODY);
	const thick = roll.chance(0.5);
	for (const x of [-1, 1]) for (const z of [-1, 1]) thick ? m.with(() => m.at(x * w * 0.8, h / 2 - 0.3, z * d * 0.8).cylinder(0.075, h + 0.6, 24)) : lattice(x * w * 0.8, z * d * 0.8, -0.4, h, 0.07, 0.055, 9);
	if (thick) for (const y of [0.35, 0.7]) for (const z of [-1, 1]) beam(m, [-w * 0.8, h * y, z * d * 0.8], [w * 0.8, h * (1.05 - y), z * d * 0.8], 0.02, 8);
	let y = h;
	for (let i = 0, n = roll.int(2, 3); i < n; i++) {
		const [a, b] = [w * 2 * (1 - i * 0.12), d * 2 * (1 - i * 0.1)];
		m.as(SECOND).with(() => m.at(0, y, 0).box(a, 0.045, b, 0.006));
		for (let k = 0, all = roll.int(6, 12); k < all; k++) {
			const bh = roll.between(0.06, 0.2);
			m.as(roll.pick([BODY, BODY, DARK, SECOND, ACCENT])).with(() => m.at(roll.between(-0.42, 0.42) * a, y + bh / 2, roll.between(-0.4, 0.4) * b).box(roll.between(0.08, 0.3), bh, roll.between(0.08, 0.24), 0.004));
		}
		for (let k = 0; k < 9; k++) if (roll.chance(0.6)) m.as(LAMP).with(() => m.at((k / 8 - 0.5) * a * 0.94, y + 0.03, b / 2).sphere(0.011, 6));
		y += roll.between(0.18, 0.26);
	}
	m.as(BODY);
	lattice(roll.between(-0.25, 0.25), 0, y - 0.2, y + roll.between(0.7, 1.1), 0.15, 0.03, 9);
	for (const s of roll.chance(0.6) ? [-1, 1] : [1]) {
		const a = roll.between(0.4, 1);
		m.as(ACCENT);
		const [x, l] = [s * w * 0.75, roll.between(0.6, 1)];
		m.with(() => m.at(x, y - 0.06, d * 0.5).cylinder(0.035, 0.3, 14));
		for (const z of [-0.02, 0.02]) beam(m, [x, y + 0.06, d * 0.5 + z], [x + s * Math.cos(a) * l, y + Math.sin(a) * l, d * 0.5 + z], 0.008);
		beam(m, [x + s * Math.cos(a) * l, y + Math.sin(a) * l, d * 0.5], [x + s * Math.cos(a) * l, y + Math.sin(a) * l - 0.5, d * 0.5], 0.003, 3);
	}
	const f = waves(roll, roll.pick([0.06, 0.14, 0.24]));
	water(m, f, wide ? 14 : 8, DARK);
	return { mesh: m, made: made('paint', { second: 'metal', accent: 'paint', dark: 'gloss' }), frame: { center: [0, 0.85, 0], radius: 1.35 } };
}
rig.look = (roll) => ({ yaw: roll.between(-0.14, 0.14), pitch: roll.between(0.005, 0.04), fov: roll.pick([18, 32]), zoom: roll.between(0.6, 1.1), x: roll.between(-0.3, 0.3), y: roll.between(-0.2, 0.02), depth: [1.8, 3.4] });

// --- A machine nobody runs --------------------------------------------------------------------------------

export function works(roll, { face = false, wide = false } = {}) {
	const m = new Mesh();
	const [w, h, d] = face ? [1.3, 1.3, 0.8] : [roll.between(1, 1.9) * (wide ? 2 : 1), roll.between(0.9, 1.7), roll.between(0.6, 1.1)];
	m.as(DARK).box(w, h, d, 0.01);
	const unit = roll.between(0.3, 0.5);
	// A side, cut into fields, each with something of its own.
	const side = (a, b) => {
		const cut = (x, y, p, q, deep) => {
			if (deep && Math.max(p, q) > unit * roll.between(0.5, 1.6)) {
				const k = roll.pick([0.5, 0.35, 0.65]);
				return p > q ? (cut(x, y, p * k, q, deep - 1), cut(x + p * k, y, p * (1 - k), q, deep - 1)) : (cut(x, y, p, q * k, deep - 1), cut(x, y + q * k, p, q * (1 - k), deep - 1));
			}
			const out = roll.between(0.02, 0.16);
			const c = [x + p / 2, y + q / 2];
			const [g, e] = [p * 0.93, q * 0.93];
			m.with(() => {
				m.at(c[0], c[1], 0);
				const what = roll.pick(['plate', 'plate', 'vent', 'pipes', 'drum', 'frame', 'deep', 'bolts']);
				if (what === 'deep') return;
				if (what === 'drum') {
					const r = Math.min(g, e) * 0.44;
					m.as(SECOND).with(() => m.turn('x', PI / 2).cylinder(r, out * 3, 36, 0.012));
					m.as(METAL).with(() => m.at(0, 0, out * 1.5).turn('x', PI / 2).cylinder(r * 0.55, 0.03, 30, 0.006));
					return;
				}
				if (what === 'pipes') {
					const n = Math.max(2, Math.round(Math.min(g, e) / 0.055));
					for (let i = 0; i < n; i++) m.as(i % 4 === 1 ? SECOND : METAL).with(() => (g < e ? m.at((i / (n - 1) - 0.5) * g * 0.84, 0, out * 0.7) : m.at(0, (i / (n - 1) - 0.5) * e * 0.84, out * 0.7).turn('z', PI / 2)).cylinder((Math.min(g, e) / n) * 0.36, Math.max(g, e) * 1.02, 12));
					return;
				}
				m.as(roll.pick([BODY, BODY, BODY, SECOND, ACCENT, METAL]));
				if (what === 'frame') {
					for (const s of [-1, 1]) m.with(() => m.at((s * g) / 2.15, 0, out / 2).box(g * 0.08, e, out, 0.004)).with(() => m.at(0, (s * e) / 2.15, out / 2).box(g, e * 0.08, out, 0.004));
					m.as(roll.chance(0.25) ? LAMP : DARK).with(() => m.at(0, 0, 0.012).box(g * 0.8, e * 0.8, 0.01));
					return;
				}
				m.with(() => m.at(0, 0, out / 2).box(g, e, out, 0.008));
				if (what === 'vent') {
					const n = Math.max(3, Math.round(e / 0.03));
					for (let i = 0; i < n; i++) m.as(DARK).with(() => m.at(0, (i / (n - 1) - 0.5) * e * 0.8, out).box(g * 0.8, (e / n) * 0.4, 0.008));
				} else if (what === 'bolts') for (const s of [-1, 1]) for (const t of [-1, 1]) m.as(METAL).with(() => m.at(s * g * 0.41, t * e * 0.41, out).turn('x', PI / 2).cylinder(0.012, 0.016, 6));
			});
		};
		cut(-a / 2, -b / 2, a, b, 6);
	};
	m.with(() => side(w, h, m.at(0, 0, d / 2)));
	m.with(() => side(d, h, m.turn('y', PI / 2).at(0, 0, w / 2)));
	m.with(() => side(d, h, m.turn('y', -PI / 2).at(0, 0, w / 2)));
	m.with(() => side(w, d, m.turn('x', -PI / 2).at(0, 0, h / 2)));
	for (let i = 0, n = roll.int(3, 8); i < n; i++) {
		const [x, y] = [roll.between(-0.45, 0.45) * w, roll.between(-0.4, 0.3) * h];
		const o = d / 2 + roll.between(0.14, 0.24);
		const s = roll.sign();
		const e = Math.max(-w / 2, Math.min(w / 2, x + s * roll.between(0.3, 0.9)));
		m.as(i % 3 ? METAL : ACCENT).tube(curve([[x, -h / 2, o - 0.05], [x, y - 0.1, o], [x + (e - x) * 0.14, y, o], [e, y, o], [e, y + 0.1, o], [e, h / 2 + 0.1, o - 0.1]], 7), roll.between(0.014, 0.034), 12);
	}
	return { mesh: m, made: made('paint', { second: 'metal', accent: 'paint', dark: 'matte' }) };
}
works.look = (roll, format) => ({ yaw: format === 'face' ? 0.03 : roll.between(-0.16, 0.16), pitch: roll.between(0.01, 0.09), fov: roll.pick([16, 34]), zoom: format === 'face' ? 1.2 : roll.between(0.85, 2), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.1, 0.1) });
