// Models of what things are made of, left to itself: layers, columns, canyons, broken
// walls, needles, hair.

import { Mesh, vec, BODY, SECOND, ACCENT, DARK, LAMP, GROUND } from '../mesh.js';
import { noiseOf, lerp, smooth } from '../dice.js';
import { made } from './built.js';
import { somebody } from './heavy.js';

const PI = Math.PI;

// --- Layers --------------------------------------------------------------------------------

export function strata(roll, { wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	// Bent while it was soft, then cut.
	const n = roll.int(14, 34);
	const w = wide ? 7 : 2.8;
	const [a, b, c, tall] = [roll.between(0.8, 2.2), roll() * 6, roll.between(0.12, 0.44), 2.6];
	const edges = Array.from({ length: n + 1 }, (_, i) => i / n + (i % n ? roll.between(-0.4, 0.4) / n : 0));
	const gap = roll.sign() * roll.between(0, 0.34);
	const y = (x, t) => (t - 0.5) * tall + c * Math.sin(x * a + b + t * 1.3) + 0.16 * (noise(x * 1.3, t * 2, 3, 3) - 0.5);
	for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
		const [from, to] = s < 0 ? [-w / 2, -0.02] : [0.02, w / 2];
		const side = (t, back) => Array.from({ length: 30 }, (_, k) => lerp(from, to, (back ? 29 - k : k) / 29)).map((x) => [x + (y(x, t) * 0.18), y(x, t) + (s > 0 ? gap : 0)]);
		m.as(i % 7 === 3 ? ACCENT : i % 2 ? SECOND : BODY).with(() => m.at(0, 0, -0.3 + roll.between(-0.05, 0.05)).slab([...side(edges[i]), ...side(edges[i + 1] - 0.004, true)], 0.7, 0.004));
	}
	return { mesh: m, made: made('stone', { second: 'earth', accent: 'stone' }), frame: { center: [0, 0, 0], radius: 1.05 } };
}
strata.look = (roll) => ({ yaw: roll.between(-0.09, 0.09), pitch: roll.between(0.01, 0.09), fov: roll.pick([18, 34]), zoom: roll.between(0.9, 1.5), x: roll.between(-0.2, 0.2), y: roll.between(-0.1, 0.1), depth: [1.5, 2] });

// --- Columns of stone ---------------------------------------------------------------------------

export function basalt(roll, { wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const r = roll.between(0.075, 0.12);
	const off = roll() * 30;
	const rise = roll.between(0.7, 1.8);
	const kind = roll.pick(['steps', 'wall', 'island']);
	const w = wide ? 3.6 : 1.7;
	for (let i = -Math.ceil(w / (r * 1.5)); i <= w / (r * 1.5); i++) for (let k = -11; k <= 9; k++) {
		const [x, z] = [i * r * 1.52, (k + (i & 1) / 2) * r * 1.75];
		const base = kind === 'steps' ? smooth(0.9, -1.6, z) * 1.6 : kind === 'wall' ? 0.3 + smooth(0.5, 0.1, z + 0.4 * (noise(x * 1.2, off, 0, 2) - 0.5)) * 1.3 : 1.5 * smooth(1.35, 0.1, Math.hypot(x, z));
		const h = base * rise * (0.55 + 0.75 * noise(x * 1.1 + off, z * 1.1, 0, 2)) + 0.16 * noise(i * 3.1, k * 3.7, off);
		if (h < 0.06) continue;
		const turn = roll() * 0.3;
		m.as(roll.chance(0.03) ? ACCENT : roll.chance(0.3) ? SECOND : BODY).with(() => m.at(x, h / 2, z).turn('x', -PI / 2).slab(Array.from({ length: 6 }, (_, q) => {
			const a = (q / 6) * 2 * PI + turn;
			return [Math.cos(a) * r * roll.between(0.88, 1.02), Math.sin(a) * r * roll.between(0.88, 1.02)];
		}), h, 0.006));
	}
	m.as(GROUND).with(() => m.at(0, -0.01, 0).box(40, 0.02, 40));
	if (roll.chance(0.35)) somebody(m, roll.between(-0.4, 0.4), 0, 1.3, 0.13);
	return { mesh: m, made: made('stone', { second: 'stone', accent: 'gloss' }), frame: { center: [0, 0.6, -0.2], radius: 1.25 } };
}
basalt.look = (roll) => ({ yaw: roll.between(-0.1, 0.1), pitch: roll.between(0.01, 0.12), fov: roll.pick([20, 36]), zoom: roll.between(0.85, 1.6), x: roll.between(-0.2, 0.2), y: roll.between(-0.15, 0.1), depth: [1.6, 2.4] });

// --- Between two walls of rock -----------------------------------------------------------------------

export function canyon(roll) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const off = roll() * 30;
	const gap = roll.between(0.12, 0.34);
	const bend = roll.between(0.1, 0.5) * roll.sign();
	const ridges = roll.between(5, 13);
	const mid = (z) => bend * Math.sin(z * 1.3 + 0.4) * smooth(0.6, -1.2, z);
	for (const s of [-1, 1]) m.as(s < 0 ? BODY : SECOND).sheet(150, 130, (u, v) => {
		const [z, y] = [lerp(1.7, -3.4, u), lerp(-0.05, 3.2, v)];
		const smoothly = noise(z * 0.9 + off * s, y * 0.7, 1, 3);
		const layer = noise(0, y * ridges + smoothly * 3 + off, 0, 2);
		const q = gap * (0.45 + y * 0.18) + 0.75 * smoothly * smoothly + 0.075 * layer + 0.04 * noise(z * 7, y * 9, off, 3);
		return [mid(z) + s * q, y, z];
	});
	m.as(DARK).sheet(70, 30, (u, v) => {
		const [z, x] = [lerp(1.9, -3.4, u), lerp(-1.4, 1.4, v)];
		return [mid(z) + x, 0.05 * noise(x * 3, z * 3, off, 3), z];
	});
	if (roll.chance(0.75)) somebody(m, mid(-0.5) + 0.02, 0.02, -0.5, roll.between(0.14, 0.26));
	if (roll.chance(0.5)) m.as(LAMP).with(() => m.at(0, 1.6, -3.5).box(6, 4, 0.01));
	return { mesh: m, made: made('stone', { second: 'stone', dark: 'earth' }), frame: { center: [0, 0.75, 0], radius: 0.95 } };
}
canyon.look = (roll) => ({ yaw: roll.between(-0.015, 0.015), pitch: roll.between(-0.02, 0.03), fov: roll.pick([34, 48, 60]), zoom: roll.between(0.95, 1.3), x: 0, y: roll.between(-0.1, 0.1), depth: [1.3, 3.8] });

// --- A wall that gave way -------------------------------------------------------------------------------

export function fracture(roll, { wide = false } = {}) {
	const m = new Mesh();
	const w = wide ? 4.6 : 2.4;
	const hit = [roll.between(-0.4, 0.4), roll.between(-0.4, 0.4)];
	const n = wide ? 170 : roll.int(50, 110);
	const points = Array.from({ length: n }, (_, i) => {
		if (i % 3) return [roll.between(-w / 2, w / 2), roll.between(-1.2, 1.2)];
		const [a, q] = [roll() * 2 * PI, roll() ** 1.6 * 0.9];
		return [hit[0] + Math.cos(a) * q, hit[1] + Math.sin(a) * q];
	});
	const push = roll.between(0.15, 0.7);
	const reach = roll.between(0.5, 1);
	const gap = roll.between(0.004, 0.014);
	const thick = roll.between(0.1, 0.22);
	points.forEach((p, i) => {
		let cell = [[-w / 2, -1.2], [w / 2, -1.2], [w / 2, 1.2], [-w / 2, 1.2]];
		points.forEach((q, j) => {
			if (i === j || cell.length < 3) return;
			const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
			const l = Math.hypot(dx, dy);
			if (l > 1.6 || l < 1e-6) return;
			const far = (c) => ((c[0] - p[0]) * dx + (c[1] - p[1]) * dy) / l - l / 2 + gap;
			const out = [];
			cell.forEach((a, k) => {
				const b = cell[(k + 1) % cell.length];
				const [f, g] = [far(a), far(b)];
				if (f <= 0) out.push(a);
				if (f < 0 !== g < 0) out.push([a[0] + ((b[0] - a[0]) * f) / (f - g), a[1] + ((b[1] - a[1]) * f) / (f - g)]);
			});
			cell = out;
		});
		const tidy = cell.filter((a, k) => Math.hypot(a[0] - cell[(k + 1) % cell.length][0], a[1] - cell[(k + 1) % cell.length][1]) > 0.006);
		if (tidy.length < 3) return;
		const near = smooth(reach, 0, Math.hypot(p[0] - hit[0], p[1] - hit[1]));
		if (near > 0.86 && roll.chance(0.6)) return;
		m.as(roll.chance(0.03) ? ACCENT : roll.chance(0.2) ? SECOND : BODY).with(() => {
			const away = vec.unit([p[0] - hit[0], p[1] - hit[1], 0.3]);
			m.at(p[0] + away[0] * near * 0.16, p[1] + away[1] * near * 0.16, near ** 1.6 * push * roll.between(0.6, 1.5)).turn('x', near * roll.between(-0.8, 0.8)).turn('y', near * roll.between(-0.8, 0.8));
			m.slab(tidy.map((c) => [c[0] - p[0], c[1] - p[1]]), thick, 0.004);
		});
	});
	m.as(roll.chance(0.6) ? LAMP : DARK).with(() => m.at(0, 0, -thick - 0.1).box(w, 2.4, 0.01));
	return { mesh: m, made: made(roll.pick(['concrete', 'stone', 'gloss', 'concrete']), { second: 'concrete', accent: 'paint' }), frame: { center: [0, 0, 0], radius: 1.02 } };
}
fracture.look = (roll) => ({ yaw: roll.between(-0.08, 0.08), pitch: roll.between(-0.05, 0.05), roll: roll.chance(0.3) ? roll.between(-0.06, 0.06) : 0, fov: roll.pick([20, 38]), zoom: roll.between(1.05, 1.7), x: roll.between(-0.1, 0.1), y: roll.between(-0.1, 0.1) });

// --- Needles ------------------------------------------------------------------------------------------------

export function needles(roll, { wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const off = roll() * 30;
	const kind = roll.pick(['hill', 'wave', 'pit', 'rough']);
	const s = roll.between(0.055, 0.085);
	const w = wide ? 3.6 : 1.9;
	const lean = roll.between(0, 0.3);
	for (let x = -w; x <= w; x += s) for (let z = -2.1; z <= 1.1; z += s) {
		const [a, b] = [x + roll.between(-0.3, 0.3) * s, z + roll.between(-0.3, 0.3) * s];
		const q = Math.hypot(a, b + 0.4);
		const t = kind === 'hill' ? Math.exp(-q * q * 2.4) : kind === 'pit' ? smooth(0.25, 1.3, q) : kind === 'wave' ? 0.5 + 0.5 * Math.sin(a * 2.2 + b * 1.4 + off) : noise(a * 1.1 + off, b * 1.1, 0, 2) ** 1.6 * 1.5;
		const h = 0.05 + 1.05 * t * roll.between(0.75, 1.1);
		const way = [(noise(a + off, b, 5) - 0.5) * lean * 2, 1, (noise(a, b + off, 9) - 0.5) * lean * 2];
		m.as(roll.chance(0.012) ? ACCENT : roll.chance(0.25) ? SECOND : BODY).tube([[a, 0, b], [a + way[0] * h * 0.5, h * 0.5, b + way[2] * h * 0.5], [a + way[0] * h, h, b + way[2] * h]], (k) => 0.014 * (1.02 - k), 5, { caps: false });
	}
	m.as(DARK).with(() => m.at(0, -0.01, 0).box(40, 0.02, 40));
	return { mesh: m, made: made(roll.pick(['gloss', 'metal', 'smooth', 'chrome']), { dark: 'matte', accent: 'gloss' }), frame: { center: [0, 0.35, -0.3], radius: 1.05 } };
}
needles.look = (roll) => ({ yaw: roll.between(-0.1, 0.1), pitch: roll.between(0.012, 0.13), fov: roll.pick([22, 38]), zoom: roll.between(1, 1.7), x: roll.between(-0.15, 0.15), y: roll.between(-0.2, 0.05), depth: [1.5, 2.6] });

// --- Hair --------------------------------------------------------------------------------------------------------

export function strands(roll, { face = false, wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const off = roll() * 40;
	const n = wide ? 900 : roll.int(420, 760);
	const w = wide ? 3.4 : 1.3;
	const [curl, slow] = [roll.between(0.25, 0.95), roll.between(0.5, 1.3)];
	const part = roll.chance(0.5) ? roll.between(0.1, 0.4) : 0;
	const kind = face ? 'fall' : roll.pick(['fall', 'across', 'fall']);
	for (let i = 0; i < n; i++) {
		const [x, z] = [roll.between(-w, w), roll.between(-0.4, 0.4)];
		const tip = roll.chance(0.1) ? roll.between(0.4, 0.9) : 1;
		const path = Array.from({ length: 26 }, (_, k) => {
			const t = (k / 25) * tip;
			const open = part * Math.sign(x) * Math.sin(t * PI) * Math.exp(-Math.abs(x) * 1.4);
			const a = x + open + curl * (noise(x * slow + off, t * 2.2, z * 0.6, 2) - 0.5) * 2 * smooth(0, 0.5, t);
			const c = z + curl * (noise(x * slow + 7, t * 2.2 + off, z * 0.6, 2) - 0.5);
			const y = 1.4 - t * 2.8;
			return kind === 'across' ? [-y * (wide ? 2.4 : 1), a * 0.8, c] : [a, y, c];
		});
		m.as(i % 41 === 7 ? ACCENT : i % 5 === 2 ? SECOND : BODY).tube(path, roll.between(0.004, 0.011), 4, { caps: false });
	}
	return { mesh: m, made: made(roll.pick(['gloss', 'gloss', 'metal', 'smooth']), { accent: 'gloss' }), frame: { center: [0, 0, 0], radius: 1.05 } };
}
strands.look = (roll) => ({ yaw: roll.between(-0.05, 0.05), pitch: roll.between(-0.04, 0.04), roll: roll.between(-0.06, 0.06), fov: roll.pick([18, 32]), zoom: roll.between(1.05, 1.7), x: roll.between(-0.1, 0.1) });
