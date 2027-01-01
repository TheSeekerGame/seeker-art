// Models of what was not built: stone, trees, foil.

import { Mesh, curve, vec, BODY, SECOND, ACCENT, DARK, METAL, LAMP, GROUND } from '../mesh.js';
import { noiseOf, lerp, smooth } from '../dice.js';
import { made } from './built.js';

// A ball with pieces cut off it and a worn surface.
export function stone(m, roll, r, { cuts = 9, rough = 0.16, rows = 30, tall = 1 } = {}) {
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
	const kind = face ? 'one' : roll.pick(['field', 'one', 'one', 'float']);
	if (kind === 'one') {
		m.as(BODY);
		stone(m, roll, 1, { cuts: roll.int(8, 16), rows: 56, rough: roll.between(0.1, 0.3), tall: roll.between(0.75, 1.3) });
	} else if (kind === 'field') {
		for (let i = 0; i < 26; i++) {
			const far = roll() * 2.4;
			m.as(i % 4 === 1 ? SECOND : BODY).with(() => {
				m.at(roll.between(-1.6, 1.6), 0, 0.8 - far).turn('y', roll() * 6);
				stone(m, roll, roll.between(0.06, 0.3) * (i < 3 ? 1.9 : 1), { rows: 18, tall: roll.between(0.5, 1.4) });
			});
		}
		m.as(GROUND).with(() => m.at(0, -0.06, 0).box(40, 0.02, 40));
	} else {
		for (let i = 0; i < 16; i++) {
			const r = i ? roll.between(0.03, 0.22) : 0.62;
			const a = roll() * 6.3;
			const q = i ? roll.between(0.6, 1.2) : 0;
			m.as(i % 5 === 4 ? ACCENT : i % 2 ? SECOND : BODY).with(() => {
				m.at(Math.cos(a) * q, roll.between(-0.8, 0.8) * q, Math.sin(a) * q);
				stone(m, roll, r, { rows: i ? 16 : 44 });
			});
		}
	}
	return { mesh: m, made: made('stone', { accent: 'gloss', ground: 'stone', dark: 'smooth' }) };
}
rocks.look = (roll, format) => ({ yaw: roll(), pitch: roll.between(0.01, 0.09), fov: roll.pick([16, 30, 42]), zoom: format === 'face' ? 1.25 : roll.between(0.7, 1.2), x: format === 'face' ? 0 : roll.between(-0.2, 0.2), y: roll.between(-0.15, 0.1), depth: [1.6, 3] });

// Mountains, and flat ones.
export function peaks(roll, { wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const kind = roll.pick(['alps', 'alps', 'mesa']);
	const off = roll() * 40;
	const tall = roll.between(0.6, 1.2);
	const high = (x, z) => {
		const far = smooth(1.4, -1.2, z);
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

// Trees: bare, or leaning with the wind.
export function trees(roll, { wide = false } = {}) {
	const m = new Mesh();
	const kind = roll.pick(['bare', 'bare', 'wind']);
	const wind = kind === 'wind' ? roll.sign() * roll.between(0.2, 0.34) : 0;
	const bare = (r) => {
		const bend = roll.between(0.25, 0.6);
		const grow = (p, d, long, thick, deep) => {
			const pts = [p];
			let [q, e] = [p, d];
			for (let i = 0; i < 4; i++) {
				e = vec.unit([e[0] + (roll() - 0.5) * bend + wind * (deep < 7 ? 1 : 0.35), e[1] + (roll() - 0.42) * bend * 0.8, e[2] + (roll() - 0.5) * bend]);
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
	const n = wide ? roll.int(4, 9) : roll.pick([1, 1, 2, 4]);
	for (let i = 0; i < n; i++) {
		m.with(() => {
			if (n > 1) m.at((wide ? 3.6 : 2.2) * ((i + roll()) / n - 0.5), 0, -roll() * 1.6);
			const size = n > 1 ? roll.between(0.7, 1.3) : 1.6;
			bare(size * 0.62);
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
	const body = cloth ? roll.pick(['smooth', 'matte', 'gloss']) : roll.pick(['foil', 'metal', 'foil', 'gloss']);
	return { mesh: m, made: made(body), frame: { center: [0, 0, 0.15], radius: 1.1 } };
}
foil.look = (roll) => ({ yaw: roll.between(-0.07, 0.07), pitch: roll.between(-0.1, 0.05), roll: roll(), fov: roll.pick([20, 40]), zoom: roll.between(1, 1.7), depth: [1.3, 1.3] });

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

