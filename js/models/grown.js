// Models of what was not built: stone, trees, bones, cloth, foil, and what floats about.

import { Mesh, curve, vec, BODY, SECOND, ACCENT, DARK, METAL, GLASS, LAMP, GROUND } from '../mesh.js';
import { noiseOf, lerp, smooth } from '../dice.js';
import { made } from './built.js';

// A ball with pieces cut off it and a worn surface.
function stone(m, roll, r, { cuts = 9, rough = 0.16, rows = 30, tall = 1 } = {}) {
	const noise = noiseOf(roll);
	const planes = Array.from({ length: cuts }, () => [vec.unit([roll() - 0.5, (roll() - 0.5) * 0.9, roll() - 0.5]), roll.between(0.52, 0.86)]);
	const off = roll() * 90;
	m.with(() => m.scale(1, tall, 1).sphere(r, rows, {
		shape: (n) => {
			let d = 1;
			for (const [p, far] of planes) {
				const c = vec.dot(n, p);
				if (c > 0.05) d = Math.min(d, far / c);
			}
			return d * (1 + rough * (noise(n[0] * 2.6 + off, n[1] * 2.6, n[2] * 2.6, 4) - 0.5) + rough * 0.5 * (noise.ridge(n[0] * 3 + off, n[1] * 3, n[2] * 3, 3) - 0.4));
		},
	}));
}

export function rocks(roll, { face = false } = {}) {
	const m = new Mesh();
	const kind = face ? 'one' : roll.pick(['stack', 'field', 'one', 'float', 'split']);
	if (kind === 'one') {
		m.as(BODY);
		stone(m, roll, 1, { cuts: roll.int(8, 16), rows: 56, rough: roll.between(0.1, 0.3), tall: roll.between(0.75, 1.3) });
	} else if (kind === 'stack') {
		let y = 0;
		for (let i = 0, n = roll.int(3, 6); i < n; i++) {
			const r = lerp(0.62, 0.24, i / n) * roll.between(0.8, 1.2);
			const tall = roll.between(0.45, 0.8);
			m.as(i % 3 === 1 ? SECOND : BODY).with(() => {
				m.at(roll.between(-0.08, 0.08), y + r * tall * 0.72, 0).turn('z', roll.between(-0.12, 0.12));
				stone(m, roll, r, { tall, cuts: 7, rough: 0.1 });
			});
			y += r * tall * 1.42;
		}
	} else if (kind === 'field') {
		for (let i = 0; i < 26; i++) {
			const far = roll() * 2.4;
			m.as(i % 4 === 1 ? SECOND : BODY).with(() => {
				m.at(roll.between(-1.6, 1.6), 0, 0.8 - far).turn('y', roll() * 6);
				stone(m, roll, roll.between(0.06, 0.3) * (i < 3 ? 1.9 : 1), { rows: 18, tall: roll.between(0.5, 1.4) });
			});
		}
		m.as(GROUND).with(() => m.at(0, -0.06, 0).box(40, 0.02, 40));
	} else if (kind === 'float') {
		for (let i = 0; i < 16; i++) {
			const r = i ? roll.between(0.03, 0.22) : 0.62;
			const a = roll() * 6.3;
			const q = i ? roll.between(0.6, 1.2) : 0;
			m.as(i % 5 === 4 ? ACCENT : i % 2 ? SECOND : BODY).with(() => {
				m.at(Math.cos(a) * q, roll.between(-0.8, 0.8) * q, Math.sin(a) * q);
				stone(m, roll, r, { rows: i ? 16 : 44 });
			});
		}
	} else {
		// Cut through, its halves apart.
		const gap = roll.between(0.1, 0.35);
		const n = roll.int(2, 5);
		const noise = noiseOf(roll);
		for (let i = 0; i < n; i++) {
			const [a, b] = [i / n, (i + 1) / n];
			const row = (t) => {
				const y = lerp(-1, 1, t);
				const ids = Array.from({ length: 64 }, (_, j) => {
					const u = (j / 64) * 6.2832;
					const q = Math.sqrt(Math.max(0.02, 1 - y * y * 0.9)) * (0.62 + 0.35 * noise(Math.cos(u) * 1.3 + 5, y * 1.6, Math.sin(u) * 1.3, 4));
					return [q * Math.cos(u), q * Math.sin(u)];
				});
				return ids;
			};
			m.as(i % 2 ? SECOND : BODY).with(() => {
				m.at(roll.between(-0.14, 0.14), (i - (n - 1) / 2) * gap, 0);
				m.sheet(14, 64, (u, v) => {
					const t = lerp(a, b, u);
					const [x, z] = row(t)[Math.round(v * 64) % 64];
					return [x, lerp(-1, 1, t) * 0.9, z];
				});
				for (const t of [a, b]) m.as(roll.chance(0.3) ? ACCENT : DARK).flat(row(t).map(([x, z]) => [x, lerp(-1, 1, t) * 0.9, z]));
			});
		}
	}
	return { mesh: m, made: made('stone', { accent: 'gloss', ground: 'stone', dark: 'smooth' }) };
}
rocks.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(0.01, 0.09), fov: roll.pick([16, 30, 42]), zoom: format === 'face' ? 1.25 : roll.between(0.7, 1.2), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.15, 0.1), depth: [1.6, 3] });

// Mountains, dunes, a coast.
export function peaks(roll, { wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const kind = roll.pick(['alps', 'alps', 'dunes', 'mesa']);
	const off = roll() * 40;
	const tall = roll.between(0.6, 1.2);
	const high = (x, z) => {
		const far = smooth(1.4, -1.2, z);
		if (kind === 'dunes') {
			const w = x * 1.3 + 0.9 * noise(x * 0.9 + off, z * 1.1, 0, 2) * 2;
			const t = w + z * 1.9 - Math.floor(w + z * 1.9);
			return (0.1 + far * 0.3) * (t < 0.72 ? smooth(0, 0.72, t) : smooth(1, 0.72, t)) * (0.5 + noise(x + off, z, 3, 2)) + far * 0.22 * noise(x * 0.8, z * 0.8 + off, 0, 2);
		}
		const warp = noise(x * 1.1 + off, z * 1.1, 4, 2) - 0.5;
		let h = noise.ridge(x * 0.85 + off + warp, z * 0.85 + warp, 0, 6) * 1.05 + 0.3 * noise(x * 0.5 + off, z * 0.5, 7, 2);
		if (kind === 'mesa') h = smooth(0.42, 0.52, h) * 0.45 + smooth(0.7, 0.76, h) * 0.3 + h * 0.25;
		return h * (0.12 + far * tall);
	};
	const w = wide ? 9 : 4.6;
	m.as(BODY).sheet(wide ? 300 : 210, 150, (u, v) => {
		const [x, z] = [lerp(-w / 2, w / 2, u), lerp(1.5, -2.6, v)];
		return [x, high(x, z) - 0.25, z];
	});
	if (roll.chance(0.22)) m.as(roll.pick([ACCENT, DARK, METAL])).with(() => m.at(roll.between(-0.5, 0.5), high(0, -0.4) + 0.05, -0.4).turn('y', 0.5).box(0.08, roll.between(0.3, 0.9), 0.08, 0.004));
	return { mesh: m, made: made(kind === 'alps' ? 'stone' : 'earth', { accent: 'gloss', dark: 'smooth' }), frame: { center: [0, 0.12, -0.5], radius: 1.1 } };
}
peaks.look = (roll) => ({ yaw: roll.between(-0.05, 0.05), pitch: roll.between(0.012, 0.085), fov: roll.pick([20, 34, 50]), zoom: roll.between(0.95, 1.5), y: -roll.between(0.1, 0.5), x: 0, depth: [1.9, 2.4] });

// Trees: bare ones and pines.
export function trees(roll, { wide = false } = {}) {
	const m = new Mesh();
	const pine = roll.chance(0.42);
	const bare = (r) => {
		const bend = roll.between(0.25, 0.6);
		const grow = (p, d, long, thick, deep) => {
			const pts = [p];
			let [q, e] = [p, d];
			for (let i = 0; i < 4; i++) {
				e = vec.unit([e[0] + (roll() - 0.5) * bend, e[1] + (roll() - 0.42) * bend * 0.8, e[2] + (roll() - 0.5) * bend]);
				q = vec.add(q, vec.times(e, long / 4));
				pts.push(q);
			}
			m.tube(deep > 2 ? curve(pts, 3) : pts, (t) => thick * (1 - 0.42 * t), deep > 3 ? 12 : deep > 1 ? 7 : 4, { caps: false });
			if (deep <= 0) return;
			const n = roll.pick([2, 2, 3]);
			for (let i = 0; i < n; i++) {
				const side = vec.unit([roll() - 0.5, roll() * 0.5 - 0.1, roll() - 0.5]);
				const k = i === 0 ? 0.35 : roll.between(0.6, 1.1);
				grow(i === 0 ? q : pts[roll.int(2, 4)], vec.unit(vec.add(e, vec.times(side, k))), long * roll.between(0.66, 0.86), thick * (i === 0 ? 0.6 : 0.42), deep - 1);
			}
		};
		m.as(BODY);
		grow([0, 0, 0], [0, 1, 0], r * 0.62, r * 0.055, 7);
		for (let i = 0; i < 5; i++) m.tube(curve([[0, r * 0.1, 0], [Math.cos(i * 1.3) * r * 0.07, r * 0.02, Math.sin(i * 1.3) * r * 0.07], [Math.cos(i * 1.3) * r * 0.2, -r * 0.03, Math.sin(i * 1.3) * r * 0.2]], 4), (t) => r * 0.04 * (1 - t * 0.8), 7, { caps: false });
	};
	const fir = (h) => {
		m.as(SECOND).tube([[0, 0, 0], [h * 0.01, h * 0.5, 0], [0, h, 0]], (t) => h * 0.016 * (1 - t * 0.85), 7, { caps: false });
		m.as(BODY);
		const tiers = roll.int(26, 38);
		const low = roll.between(0.12, 0.42);
		const full = roll.between(0.55, 0.95);
		for (let i = 0; i < tiers; i++) {
			const t = low + (1 - low) * (i / tiers);
			const reach = h * 0.26 * full * (1 - t) ** 0.8 * roll.between(0.6, 1.15) + h * 0.012;
			const n = roll.int(5, 8);
			for (let k = 0; k < n; k++) {
				if (roll.chance(0.16)) continue;
				const a = (k / n) * 6.28 + i * 2.4 + roll() * 0.5;
				const [c, s] = [Math.cos(a), Math.sin(a)];
				const q = reach * roll.between(0.65, 1.1);
				const drop = q * roll.between(0.25, 0.6);
				const at = (u) => [c * q * u, t * h - drop * u * u + q * 0.12 * u, s * q * u];
				m.tube([at(0), at(0.5), at(1)], h * 0.002, 3, { caps: false });
				// Needles, in hanging tufts.
				const tufts = Math.max(3, Math.round((q / h) * 46));
				for (let j = 1; j <= tufts; j++) {
					const u = j / tufts;
					const p = at(u);
					const w = h * 0.03 * (1.15 - u * 0.6);
					for (const side of [-1, 1]) {
						const e = [p[0] + (-s * side * 0.8 + c * 0.5) * w * roll.between(0.6, 1.2), p[1] - w * roll.between(0.2, 0.9), p[2] + (c * side * 0.8 + s * 0.5) * w * roll.between(0.6, 1.2)];
						const f = [p[0] + c * w * 0.34, p[1] + w * 0.1, p[2] + s * w * 0.34];
						m.flat([p, e, f]);
					}
				}
			}
		}
	};
	const n = wide ? roll.int(4, 9) : roll.pick(pine ? [1, 1, 3, 7] : [1, 1, 2, 4]);
	for (let i = 0; i < n; i++) {
		m.with(() => {
			if (n > 1) m.at((wide ? 3.6 : 2.2) * ((i + roll()) / n - 0.5), 0, -roll() * 1.6);
			const size = n > 1 ? roll.between(0.7, 1.3) : 1.6;
			if (pine) fir(size * 1.15);
			else bare(size * 0.62);
		});
	}
	const noise = noiseOf(roll);
	if (roll.chance(0.7)) {
		m.as(DARK).sheet(70, 50, (u, v) => {
			const [x, z] = [lerp(-2.6, 2.6, u), lerp(1.2, -2.4, v)];
			return [x, 0.22 * (noise(x * 1.2, z * 1.2, 0, 4) - 0.55) - 0.02 - 0.12 * smooth(0.3, 1.2, z), z];
		});
	}
	return { mesh: m, made: made('matte', { dark: 'stone' }), frame: { center: [0, 0.9, 0], radius: 1.2 } };
}
trees.look = (roll) => ({ yaw: roll.between(-0.1, 0.1), pitch: roll.between(-0.02, 0.03), fov: roll.pick([14, 30]), zoom: roll.between(0.62, 1.12), x: roll.between(-0.35, 0.35), y: -roll.between(0.02, 0.3), depth: [1.7, 2.8] });

// Dry plants: ferns, seed heads, thick leaves.
export function plants(roll, { face = false } = {}) {
	const m = new Mesh();
	const kind = face ? roll.pick(['seed', 'leaves']) : roll.pick(['fern', 'seed', 'leaves', 'stalks']);
	const leaf = (path, wide, fold = 0.35, steps = 16) => {
		const pts = curve(path, Math.ceil(steps / (path.length - 1)));
		m.sheet(pts.length - 1, 6, (u, v) => {
			const i = Math.round(u * (pts.length - 1));
			const p = pts[i];
			const d = vec.unit(vec.sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
			const side = vec.unit(vec.cross(d, Math.abs(d[1]) > 0.97 ? [0, 0, 1] : [0, 1, 0]));
			const up = vec.cross(side, d);
			const w = wide * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.94)) ** 0.8 * (1.15 - u * 0.3);
			const t = v * 2 - 1;
			return vec.add(p, vec.add(vec.times(side, t * w), vec.times(up, Math.abs(t) * w * fold)));
		}).next();
	};
	if (kind === 'fern') {
		for (let k = 0, all = roll.int(1, 4); k < all; k++) {
			const a = roll.between(-0.9, 0.9);
			const spine = curve([[0, 0, 0], [a * 0.25, 0.6, k * 0.1], [a * 0.7, 1.2, k * 0.2], [a * 1.5, 1.6, k * 0.3]], 12);
			m.as(SECOND).tube(spine, (t) => 0.014 * (1.1 - t), 6);
			m.as(k ? SECOND : BODY);
			for (let i = 4; i < spine.length - 1; i++) {
				const t = i / spine.length;
				const long = 0.5 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)) * roll.between(0.85, 1.05);
				const d = vec.unit(vec.sub(spine[i + 1], spine[i - 1]));
				for (const s of [-1, 1]) {
					const out = [-d[1] * s, d[0] * s, 0.12];
					const p = spine[i];
					leaf([p, vec.add(p, vec.add(vec.times(out, long * 0.5), vec.times(d, long * 0.14))), vec.add(p, vec.add(vec.times(out, long), [d[0] * long * 0.3, d[1] * long * 0.3 - long * 0.22, -0.1 * long]))], 0.032, 0.3, 8);
				}
			}
		}
	} else if (kind === 'seed') {
		const r = 0.45;
		const n = roll.pick([180, 320, 520]);
		const long = roll.between(0.2, 0.7);
		const tips = roll.chance(0.5);
		m.as(DARK).sphere(r, 24);
		for (let i = 0; i < n; i++) {
			const y = 1 - (2 * (i + 0.5)) / n;
			const a = i * 2.39996;
			const d = [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)];
			const e = r + long * roll.between(0.75, 1.05);
			m.as(i % 11 === 5 ? SECOND : BODY).tube([vec.times(d, r * 0.95), vec.times(d, (r + e) / 2), vec.times(d, e)], (t) => 0.02 * (1 - t * 0.85), 5, { caps: false });
			if (tips) m.as(i % 7 === 3 ? ACCENT : METAL).with(() => m.at(...vec.times(d, e)).sphere(0.018, 5));
		}
		if (!face) m.as(SECOND).tube(curve([[0, -0.4, 0], [0.05, -1, 0.05], [-0.05, -2.2, 0]], 6), 0.03, 10);
	} else if (kind === 'leaves') {
		const n = roll.int(14, 34);
		const long = roll.between(0.8, 1.2);
		for (let i = 0; i < n; i++) {
			const t = i / n;
			const a = i * 2.39996;
			const up = lerp(1.35, 0.12, t);
			const d = [Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)];
			const q = long * lerp(0.5, 1, t);
			m.as(i % 6 === 5 ? SECOND : BODY);
			leaf([vec.times(d, 0.03), vec.add(vec.times(d, q * 0.5), [0, q * 0.05, 0]), vec.add(vec.times(d, q), [0, -q * 0.16 * t, 0])], roll.between(0.08, 0.13) * lerp(0.7, 1.3, t), 0.5, 14);
		}
		m.shift(0, 0, -0.35, 0);
	} else {
		for (let i = 0; i < 22; i++) {
			const x = roll.between(-1, 1);
			const a = roll.between(-0.4, 0.4);
			const h = roll.between(0.8, 2);
			const z = roll.between(-0.9, 0.5);
			const path = curve([[x * 0.5, -1, z], [x * 0.7 + a * 0.2, -1 + h * 0.5, z], [x + a, -1 + h, z]], 9);
			m.as(i % 3 ? BODY : SECOND).tube(path, 0.008, 5);
			const [top, d] = [path.at(-1), vec.sub(path.at(-1), path.at(-3))];
			if (i % 4 === 0) m.as(i % 8 ? SECOND : ACCENT).with(() => m.at(...top).aim(d).sphere(0.07, 12, { shape: (n) => 1 + 0.15 * Math.cos(Math.atan2(n[2], n[0]) * 8) }));
			else {
				m.as(BODY);
				for (let k = 0; k < 9; k++) {
					const p = path[path.length - 1 - k];
					leaf([p, [p[0] + 0.1 * (k % 2 ? 1 : -1), p[1] + 0.1, p[2]], [p[0] + 0.15 * (k % 2 ? 1 : -1), p[1] + 0.12, p[2] + 0.05]], 0.018, 0.3, 6);
				}
			}
		}
	}
	return { mesh: m, made: made('matte', { second: 'smooth', metal: 'metal' }) };
}
plants.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(-0.02, 0.1), fov: roll.pick([14, 30]), zoom: format === 'face' ? 1.35 : roll.between(0.8, 1.35), x: format === 'face' ? 0 : roll.between(-0.25, 0.25), y: roll.between(-0.1, 0.1) });

// Crumpled foil, or a cloth let fall.
export function foil(roll) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const cloth = roll.chance(0.45);
	const off = roll() * 50;
	const [fine, deep] = [roll.between(1.3, 2.6), roll.between(0.16, 0.34)];
	const folds = roll.between(3, 7);
	const lean = roll.between(-0.6, 0.6);
	// Flat faces that meet in straight creases: zigzags across each other, each a little bent.
	const folds_ = Array.from({ length: 11 }, (_, i) => {
		const turn = roll() * 3.1416;
		const long = 1.5 * 0.8 ** i;
		return [Math.cos(turn) / long, Math.sin(turn) / long, roll() * 9, long * roll.between(0.3, 0.62), roll.between(0.3, 0.9)];
	});
	const creased = (x, y) => {
		let h = 0;
		const [u, v] = [noise(x * 1.2 + off, y * 1.2, 1, 2) - 0.5, noise(x * 1.2 + off, y * 1.2, 8, 2) - 0.5];
		for (const [a, b, c, k, bend] of folds_) {
			const t = (x + u * bend) * a + (y + v * bend) * b + c;
			h += Math.abs((((t % 1) + 1) % 1) - 0.5) * k;
		}
		return h * fine * 0.62;
	};
	const draped = (x, y) => {
		const w = noise(x * 0.9 + off, y * 0.9, 0, 2) * 2.4;
		const t = x * folds * 0.8 + y * lean * folds * 0.4 + w * 2.4;
		const s = Math.sin(t + 0.5 * Math.sin(t * 0.5 + w));
		return 0.75 * (1 - Math.abs(s)) ** 1.5 + 0.3 * Math.sin(t * 0.37 + 2) + 0.25 * (1 - Math.abs(Math.sin(t * 1.7 + w * 3))) ** 2 * noise(x * 1.5, y * 1.5, 3) + 0.5 * noise(x * 0.8, y * 0.8 + off, 2, 2);
	};
	m.as(BODY).sheet(200, 200, (u, v) => {
		const [x, y] = [lerp(-1.9, 1.9, u), lerp(-1.9, 1.9, v)];
		return [x, y, (cloth ? draped(x, y) : creased(x, y)) * deep * (cloth ? 1.5 : 1)];
	});
	const body = cloth ? roll.pick(['smooth', 'matte', 'gloss']) : roll.pick(['chrome', 'metal', 'chrome', 'gloss']);
	return { mesh: m, made: made(body), frame: { center: [0, 0, 0.15], radius: 1.1 } };
}
foil.look = (roll) => ({ yaw: roll.between(-0.07, 0.07), pitch: roll.between(-0.1, 0.05), roll: roll(), fov: roll.pick([20, 40]), zoom: roll.between(1, 1.7), depth: [1.3, 1.3] });

// Paper and walls blown apart along lines that cross.
export function shards(roll) {
	const m = new Mesh();
	const arms = roll.pick([2, 3, 3, 5, 7]);
	const turn = roll() * 3.14;
	const n = roll.int(70, 150);
	const middle = [roll.between(-0.25, 0.25), roll.between(-0.25, 0.25)];
	const thick = roll.pick([0.012, 0.02, 0.05]);
	for (let i = 0; i < n; i++) {
		const a = turn + ((i % arms) / arms) * 6.283 + roll.between(-0.16, 0.16);
		const far = roll() ** 0.75 * 1.5;
		const long = roll.between(0.16, 0.75) * (1.15 - far * 0.45);
		const wide = long * roll.between(0.06, 0.4);
		const [c, s] = [Math.cos(a), Math.sin(a)];
		const material = i % 23 === 7 ? ACCENT : i % 9 === 4 ? DARK : i % 4 === 1 ? SECOND : BODY;
		m.as(material).with(() => {
			m.at(middle[0] + c * far, middle[1] + s * far, roll.between(-0.1, 0.32) * (1.2 - far * 0.5)).turn('z', a + roll.between(-0.3, 0.3) + (roll.chance(0.2) ? 1.571 : 0)).turn('x', roll.between(-0.9, 0.9)).turn('y', roll.between(-0.5, 0.5));
			const [x, y] = [long / 2, wide / 2];
			if (i % 6 === 2) m.slab([[-x, -y], [x, -y * roll()], [x * roll.between(-0.2, 0.6), y]], thick);
			else if (i % 6 === 5) {
				// A frame, or a run of slats.
				for (let k = 0; k < 7; k++) m.with(() => m.at(-x + (k / 6) * long, 0, 0).box(0.012, wide * 1.6, thick));
				for (const q of [-1, 1]) m.with(() => m.at(0, q * y * 1.6, 0).box(long, 0.014, thick * 1.2));
			} else m.slab([[-x, -y], [x * roll.between(0.7, 1), -y * roll.between(0.5, 1)], [x, y * roll.between(0.3, 1)], [-x * roll.between(0.6, 1), y]], thick);
		});
	}
	for (let k = 0, all = roll.int(4, 12); k < all; k++) m.as(METAL).with(() => m.at(middle[0], middle[1], 0.2).turn('z', turn + roll() * 6.3).at(0.6, 0, 0).box(roll.between(0.8, 1.8), 0.006, 0.006));
	m.as(GROUND).with(() => m.at(0, 0, -0.25).box(40, 40, 0.02));
	return { mesh: m, made: made('paper', { second: 'paper', accent: 'matte', dark: 'matte', ground: 'paper' }), frame: { center: [0, 0, 0], radius: 1.15 } };
}
shards.look = (roll) => ({ yaw: roll.between(-0.06, 0.06), pitch: roll.between(-0.06, 0.06), roll: 0, fov: roll.pick([14, 34]), zoom: roll.between(0.8, 1.35), x: roll.between(-0.15, 0.15), y: roll.between(-0.15, 0.15), depth: [1.3, 1.3] });

// Sinews between points, thick where they meet.
export function web(roll) {
	const m = new Mesh();
	const n = roll.int(34, 64);
	const flat = roll.between(0.3, 0.8);
	const points = Array.from({ length: n }, () => [roll.between(-1.5, 1.5), roll.between(-1.5, 1.5), roll.between(-1, 1) * flat]);
	const size = points.map(() => roll.between(0.03, 0.075));
	const used = new Set();
	const pairs = new Set();
	points.forEach((p, i) => {
		const near = points.map((q, j) => [Math.hypot(...vec.sub(p, q)), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]);
		for (const [, j] of near.slice(0, roll.pick([2, 3, 4]))) pairs.add(i < j ? `${i} ${j}` : `${j} ${i}`);
	});
	let k = 0;
	for (const pair of pairs) {
		const [i, j] = pair.split(' ').map(Number);
		const [a, b] = [points[i], points[j]];
		const long = Math.hypot(...vec.sub(a, b));
		if (long > 1.3) continue;
		used.add(i).add(j);
		const r = roll.between(0.008, 0.022);
		const sag = vec.add(vec.times(vec.add(a, b), 0.5), [roll.between(-0.1, 0.1), roll.between(-0.14, 0.04), roll.between(-0.1, 0.1)]);
		k++;
		m.as(k % 9 === 6 ? ACCENT : k % 4 === 3 ? SECOND : BODY);
		const wob = roll() * 9;
		// Each end grows into the knot it hangs from.
		m.tube(curve([a, sag, b], 14), (t) => r + (size[i] - r) * Math.exp(-t * long * 15) + (size[j] - r) * Math.exp(-(1 - t) * long * 15) + r * 0.3 * Math.sin(t * 19 + wob), 12, { caps: false });
	}
	for (const i of used) m.as(i % 11 === 1 ? ACCENT : i % 4 === 1 ? SECOND : BODY).with(() => m.at(...points[i]).sphere(size[i] * 1.02, 12));
	return { mesh: m, made: made('gloss', { second: 'gloss' }), frame: { center: [0, 0, 0], radius: 1.1 } };
}
web.look = (roll) => ({ yaw: roll.between(-0.12, 0.12), pitch: roll.between(-0.1, 0.1), fov: roll.pick([20, 44]), zoom: roll.between(0.95, 1.6), depth: [1.5, 1.5] });

// A spine, and ribs if there are any.
export function spine(roll, { face = false } = {}) {
	const m = new Mesh();
	const n = face ? 22 : roll.int(18, 30);
	const ribs = roll.chance(0.5);
	const wave = roll.between(0.2, 0.6);
	const coil = face || roll.chance(0.35);
	const at = (t) => {
		if (coil) {
			const u = 1 - (1 - t) ** 1.25;
			const a = u * (face ? 5.4 : 7.6);
			const q = lerp(1, face ? 0.4 : 0.22, u);
			return [Math.cos(a) * q, Math.sin(a) * q, t * 0.5];
		}
		return [Math.sin(t * 4.4) * wave, lerp(-1.3, 1.3, t), Math.cos(t * 3) * wave * 0.6];
	};
	for (let i = 0; i < n; i++) {
		const t = i / (n - 1);
		const p = at(t);
		const d = vec.sub(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01)));
		const s = (Math.hypot(...vec.sub(at(Math.min(1, t + 0.5 / (n - 1))), at(Math.max(0, t - 0.5 / (n - 1))))) / 0.118) * (t === 0 || t === 1 ? 2 : 1);
		m.with(() => {
			m.at(...p).aim(d).scale(s);
			const h = 0.05;
			m.as(BODY).lathe([[0, -h], [0.07, -h], [0.085, -h * 0.8], [0.06, 0], [0.085, h * 0.8], [0.07, h], [0, h]], 24, { crease: 0.9 });
			m.as(i % 2 ? SECOND : BODY).tube(curve([[0, 0, -0.05], [0, -0.01, -0.13], [0, -0.06, -0.24]], 5), (u) => 0.026 * (1.2 - u * 0.6), 8);
			for (const q of [-1, 1]) {
				m.as(BODY).tube(curve([[q * 0.05, 0, -0.03], [q * 0.13, 0.015, -0.07], [q * 0.21, 0.01, -0.09]], 5), (u) => 0.024 * (1.15 - u * 0.5), 8);
				m.with(() => m.at(q * 0.2, 0.01, -0.09).sphere(0.024, 8));
				if (ribs && i > n * 0.25 && i < n * 0.8) m.as(SECOND).tube(curve([[q * 0.07, 0, 0], [q * 0.34, -0.03, 0.02], [q * 0.46, -0.1, 0.26], [q * 0.3, -0.18, 0.5], [q * 0.08, -0.2, 0.56]], 7), (u) => 0.018 * (1 - u * 0.35), 7);
			}
		});
		if (i < n - 1) m.as(i % 5 === 2 ? ACCENT : DARK).with(() => m.at(...at(t + 0.5 / (n - 1))).aim(d).scale(s).cylinder(0.055, 0.05, 20, 0.01));
	}
	return { mesh: m, made: made('smooth', { dark: 'smooth' }) };
}
spine.look = (roll, format) => ({ yaw: format === 'face' ? 0.5 : roll.pick([0.5, 0.25, roll()]), pitch: roll.between(-0.05, 0.05), roll: roll.between(-0.1, 0.1), fov: roll.pick([14, 30]), zoom: format === 'face' ? 1.25 : roll.between(0.95, 1.6), x: format === 'face' ? 0 : roll.between(-0.2, 0.2) });

// Shells, wound the way they grow.
export function shell(roll) {
	const m = new Mesh();
	const turns = roll.between(2.4, 4);
	const grow = roll.between(0.14, 0.22);
	const rise = roll.pick([0, 0, 0.35, 0.9]);
	const ribs = roll.int(0, 1) * roll.int(9, 22);
	const [nu, nv] = [Math.round(turns * 60), 26];
	const tube = roll.between(0.44, 0.6);
	const flat = roll.between(0.75, 1.15);
	const end = turns * 6.2832;
	m.as(BODY).sheet(nu, nv, (u, v) => {
		const a = u * end;
		const q = Math.exp(grow * (a - end));
		const b = v * 6.2832;
		const r = q * tube * (1 + (ribs ? 0.07 * Math.abs(Math.sin((a * ribs) / 2)) : 0.015 * Math.sin(a * 21)));
		const out = q * (1 - tube * 0.3) + r * Math.cos(b);
		return [out * Math.cos(a), r * Math.sin(b) * flat - rise * (1 - q) * -1.2, out * Math.sin(a)];
	});
	m.as(DARK).with(() => m.at(0, rise * 0.1, 0).sphere(0.05, 8));
	return { mesh: m, made: made(roll.pick(['gloss', 'smooth', 'chrome', 'matte'])) };
}
shell.look = (roll, format) => ({ yaw: roll(), pitch: roll.pick([0.25, 0.2, 0.14, -0.21]), roll: roll(), fov: roll.pick([14, 30]), zoom: format === 'face' ? 1.25 : roll.between(0.8, 1.6), x: format === 'face' ? 0 : roll.between(-0.25, 0.25) });

// Only the edges of a thing.
export function cage(roll, { face = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const kind = face ? roll.pick(['ball', 'knot']) : roll.pick(['ball', 'land', 'knot', 'rooms', 'land']);
	const r = roll.between(0.004, 0.009);
	const net = (nu, nv, f, { u: loopU = false, v: loopV = false, cross = false } = {}) => {
		const all = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => f(i / nu, j / nv)));
		for (let i = 0; i <= nu; i++) if (!loopU || i < nu) m.as(i % 7 === 3 ? SECOND : BODY).tube(all[i], r, 4, { caps: false });
		for (let j = 0; j <= nv; j++) if (!loopV || j < nv) m.as(BODY).tube(all.map((row) => row[j]), r, 4, { caps: false });
		if (cross) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) m.tube((i + j) % 2 ? [all[i][j], all[i + 1][j + 1]] : [all[i + 1][j], all[i][j + 1]], r * 0.7, 3, { caps: false });
		return all;
	};
	if (kind === 'ball') {
		const bump = roll.between(0.1, 0.55);
		net(roll.int(16, 26), roll.int(20, 34), (u, v) => {
			const [a, b] = [u * Math.PI, v * 6.2832];
			const n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
			return vec.times(n, 1 - bump + bump * 1.6 * noise(n[0] * 1.7 + 3, n[1] * 1.7, n[2] * 1.7, 2));
		}, { v: true, cross: roll.chance(0.4) });
		if (roll.chance(0.6)) m.as(roll.pick([ACCENT, LAMP, DARK])).sphere(roll.between(0.1, 0.3), 20);
	} else if (kind === 'land') {
		net(44, 34, (u, v) => {
			const [x, z] = [lerp(-1.9, 1.9, u), lerp(1, -2, v)];
			return [x, 0.75 * noise.ridge(x * 0.9 + 4, z * 0.9, 1, 3) * smooth(1, -1, z) - 0.3, z];
		});
	} else if (kind === 'knot') {
		const [p, q] = roll.pick([[2, 3], [3, 2], [3, 4], [2, 5]]);
		const wide = roll.between(0.16, 0.3);
		const along = (t) => {
			const a = t * 6.2832;
			const k = 0.66 + 0.3 * Math.cos(q * a);
			return [k * Math.cos(p * a), k * Math.sin(p * a), 0.34 * Math.sin(q * a)];
		};
		net(110, 10, (u, v) => {
			const c = along(u);
			const d = vec.unit(vec.sub(along(u + 0.002), along(u - 0.002)));
			const side = vec.unit(vec.cross(d, [0.13, 0.2, 0.97]));
			const up = vec.cross(d, side);
			return vec.add(c, vec.add(vec.times(side, Math.cos(v * 6.2832) * wide), vec.times(up, Math.sin(v * 6.2832) * wide)));
		}, { u: true, v: true });
	} else {
		for (let i = 0; i < 9; i++) {
			const s = [roll.between(0.3, 1.5), roll.between(0.3, 1.5), roll.between(0.3, 1.5)];
			m.as(i % 4 === 3 ? ACCENT : BODY).with(() => {
				m.at(roll.between(-0.6, 0.6), roll.between(-0.5, 0.5), roll.between(-0.6, 0.6));
				for (let k = 0; k < 3; k++) for (const a of [-1, 1]) for (const b of [-1, 1]) {
					const [e, f] = [[0, 0, 0], [0, 0, 0]];
					e[k] = -s[k] / 2;
					f[k] = s[k] / 2;
					e[(k + 1) % 3] = f[(k + 1) % 3] = (a * s[(k + 1) % 3]) / 2;
					e[(k + 2) % 3] = f[(k + 2) % 3] = (b * s[(k + 2) % 3]) / 2;
					m.tube([e, f], r, 4, { caps: false });
				}
			});
		}
	}
	return { mesh: m, made: made('smooth') };
}
cage.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(0.01, 0.1), fov: roll.pick([14, 36]), zoom: format === 'face' ? 1.25 : roll.between(0.85, 1.35), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), depth: [1.5, 2] });

// Rings, one inside another, seen from close by.
export function rings(roll, { face = false } = {}) {
	const m = new Mesh();
	const n = roll.int(3, 8);
	const loose = roll.pick([0.06, 0.25, 0.7]);
	for (let i = 0; i < n; i++) {
		const r = face ? lerp(1, 0.25, i / n) : roll.between(0.35, 1);
		m.as(i % 4 === 2 ? ACCENT : i % 3 === 1 ? SECOND : i % 5 === 3 ? GLASS : BODY).with(() => {
			if (!face) m.at(roll.between(-0.5, 0.5) * loose * 2, roll.between(-0.3, 0.3) * loose, roll.between(-0.5, 0.5) * loose * 2);
			m.turn('x', roll.between(-1, 1) * (loose + 0.15)).turn('z', roll.between(-1, 1) * loose);
			if (roll.chance(0.55)) m.torus(r, r * roll.between(0.05, 0.17), 110, 26);
			else {
				const [w, h] = [r * roll.between(0.06, 0.2), r * roll.between(0.06, 0.4)];
				m.lathe([[r, -h / 2], [r + w - 0.01, -h / 2], [r + w, -h / 2 + 0.01], [r + w, h / 2 - 0.01], [r + w - 0.01, h / 2], [r, h / 2], [r, -h / 2]], 110, { crease: 1 });
			}
		});
	}
	if (roll.chance(0.45)) m.as(roll.pick([LAMP, DARK, ACCENT])).sphere(face ? 0.16 : roll.between(0.1, 0.24), 30);
	const body = roll.pick(['chrome', 'gloss', 'chrome']);
	return { mesh: m, made: made(body, { second: 'chrome' }) };
}
rings.look = (roll, format) => ({ yaw: roll(), pitch: format === 'face' ? roll.between(0.12, 0.25) : roll.between(0.03, 0.2), roll: roll(), fov: roll.pick([18, 40]), zoom: format === 'face' ? 1.25 : roll.between(0.9, 2), x: format === 'face' ? 0 : roll.between(-0.45, 0.45), y: format === 'face' ? 0 : roll.between(-0.4, 0.4) });

// Bits of light in the dark, and where they have been.
export function swarm(roll) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const n = roll.int(60, 260);
	const big = roll.between(0.006, 0.014);
	const shape = roll.pick(['cloud', 'ring', 'fall']);
	const off = roll() * 20;
	for (let i = 0; i < n; i++) {
		let p;
		if (shape === 'ring') {
			const a = roll() * 6.3;
			const q = 0.8 + (roll() - 0.5) * 0.5 * roll();
			p = [q * Math.cos(a), (roll() - 0.5) * 0.3 * roll(), q * Math.sin(a)];
		} else if (shape === 'fall') p = [(roll() - 0.5) * 2 * (roll() * 0.7 + 0.3), lerp(-1, 1, roll() ** 1.6), (roll() - 0.5) * 1.4];
		else {
			const d = vec.unit([roll() - 0.5, roll() - 0.5, roll() - 0.5]);
			p = vec.times(d, roll() ** 1.5 * 1.1);
		}
		const s = big * roll.pick([0.6, 1, 1, 1.5, 2.6]);
		m.as(i % 6 === 2 ? ACCENT : i % 4 === 1 ? SECOND : LAMP).with(() => m.at(...p).box(s, s, s));
		if (i % 5 === 0) {
			const line = [p];
			let q = p;
			for (let k = 0; k < 26; k++) {
				const a = noise(q[0] * 1.5 + off, q[1] * 1.5, q[2] * 1.5) * 12;
				q = [q[0] + Math.cos(a) * 0.035, q[1] + Math.sin(a) * 0.035, q[2] + Math.sin(a * 1.7) * 0.02];
				line.push(q);
			}
			m.as(DARK).tube(line, (t) => 0.0026 * (1 - t), 3, { caps: false });
		}
	}
	return { mesh: m, made: made('lamp', { second: 'lamp', accent: 'lamp', dark: 'lamp' }), lights: true, frame: { center: [0, 0, 0], radius: 1.1 } };
}
swarm.look = (roll) => ({ yaw: roll(), pitch: roll.between(0.02, 0.12), fov: 44, zoom: roll.between(0.9, 1.4), x: roll.between(-0.25, 0.25), y: roll.between(-0.2, 0.2), depth: [1.5, 1.5] });

// Torn sheets one behind another, a light behind them all.
export function veils(roll) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const n = roll.int(3, 5);
	const lean = roll.between(-0.5, 0.5);
	const middle = roll.between(-0.3, 0.3);
	for (let i = 0; i < n; i++) {
		const z = 0.5 - i * 0.3;
		const open = roll.between(0.1, 0.3) * (1 + i * 0.5);
		const mid = middle + roll.between(-0.1, 0.1);
		const off = roll() * 60;
		for (const s of [-1, 1]) {
			m.as(i % 2 ? SECOND : BODY).sheet(90, 24, (u, v) => {
				const y = lerp(-1.9, 1.9, u);
				const edge = mid + lean * y + s * (open * (0.4 + noise(y * 1.3, off, 0, 2)) + 0.14 * (noise(y * 5, off + s * 7, 2, 4) - 0.5));
				const x = lerp(edge, s * 2.6, v);
				return [x, y, z + 0.16 * noise(x * 1.5 + off, y * 1.5, 1, 3) + 0.12 * Math.exp(-v * 9) * noise(y * 3, off, 5)];
			});
		}
	}
	m.as(LAMP).with(() => m.at(roll.between(-0.2, 0.2), roll.between(-0.4, 0.4), -n * 0.3 - 0.1).box(roll.between(1.6, 4), roll.between(1.4, 4), 0.02));
	return { mesh: m, made: made('paper', { second: 'paper' }), lights: true, frame: { center: [0, 0, 0], radius: 1.1 } };
}
veils.look = (roll) => ({ yaw: roll.between(-0.05, 0.05), pitch: roll.between(-0.05, 0.05), roll: roll.pick([0, 0.25, roll.between(-0.1, 0.1)]), fov: 36, zoom: roll.between(0.95, 1.5), depth: [1.5, 2.6] });
