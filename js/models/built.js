// Models of what people build: towers, walls, towns, stairs, masts. Each gets dice and
// returns a mesh, what its materials are made of, and how it likes to be looked at.

import { Mesh, curve, BODY, SECOND, ACCENT, DARK, METAL, GLASS, LAMP, GROUND } from '../mesh.js';
import { noiseOf } from '../dice.js';

// [surface, bumps, roughness, shine]; surfaces: 0 smooth, 1 concrete, 2 brushed metal,
// 3 stone, 4 worn paint, 5 paper, 6 earth
export const STUFF = {
	smooth: [0, 0, 0.35, 0],
	gloss: [0, 0, 0.08, 0.06],
	matte: [0, 0, 0.9, 0],
	concrete: [1, 0.5, 0.95, 0],
	metal: [2, 0, 0.3, 0.75],
	chrome: [0, 0, 0.04, 1],
	foil: [0, 0, 0.17, 1],
	stone: [3, 0.6, 0.9, 0],
	paint: [4, 0, 0.5, 0.1],
	paper: [5, 0.5, 1, 0],
	earth: [6, 0.5, 1, 0],
	glass: [0, 0, 0.06, 0.25],
	lamp: [0, 0, 1, 0],
};
export const made = (body, more = {}) => [STUFF[body], STUFF[more.second || body], STUFF[more.accent || 'gloss'], STUFF[more.dark || 'matte'], STUFF[more.metal || 'metal'], STUFF.glass, STUFF.lamp, STUFF[more.ground || 'matte']];

// One face of a building: `w` wide, `h` high, drawn around the pen, looking along z.
const FACES = {
	fins(m, roll, w, h, unit) {
		const n = Math.max(3, Math.round(w / (unit * roll.between(0.5, 1))));
		m.as(DARK).with(() => m.at(0, 0, -0.06 * unit).box(w, h, 0.04));
		m.as(BODY);
		for (let i = 0; i <= n; i++) m.with(() => m.at(-w / 2 + (i * w) / n, 0, unit * 0.16).box(unit * 0.16, h, unit * 0.42, 0.01)).next();
		const rows = Math.round(h / (unit * 2.6));
		m.as(SECOND);
		for (let j = 0; j <= rows; j++) m.with(() => m.at(0, -h / 2 + (j * h) / rows, unit * 0.04).box(w, unit * 0.14, unit * 0.14));
	},
	slats(m, roll, w, h, unit) {
		const n = Math.round(h / (unit * roll.between(0.7, 1.15)));
		const tilt = roll.between(0.15, 0.6) * roll.sign();
		const split = roll.int(1, 3);
		m.as(GLASS).with(() => m.at(0, 0, -unit * 0.1).box(w, h, 0.03));
		for (let j = 0; j < n; j++) {
			for (let k = 0; k < split; k++) {
				m.as(BODY).with(() => m.at(-w / 2 + ((k + 0.5) * w) / split, -h / 2 + ((j + 0.5) * h) / n, unit * 0.12).turn('x', tilt).box(w / split - unit * 0.1, unit * 0.36, unit * 0.07, 0.008));
			}
			if (j % 2) continue;
			for (let k = 0; k < w / unit; k++) if (roll.chance(0.3)) m.as(roll.chance(0.06) ? LAMP : DARK).with(() => m.at(-w / 2 + (k + 0.5) * unit, -h / 2 + ((j + 0.9) * h) / n, -unit * 0.06).box(unit * 0.5, unit * 0.3, 0.03));
		}
	},
	cells(m, roll, w, h, unit) {
		const [nx, ny] = [Math.max(2, Math.round(w / (unit * 1.25))), Math.max(3, Math.round(h / unit))];
		const [cw, ch] = [w / nx, h / ny];
		const deep = unit * roll.between(0.2, 0.5);
		const lit = roll.between(0, 0.06);
		for (let i = 0; i < nx; i++) {
			for (let j = 0; j < ny; j++) {
				const [x, y] = [-w / 2 + (i + 0.5) * cw, -h / 2 + (j + 0.5) * ch];
				m.as(roll.chance(lit) ? LAMP : GLASS).with(() => m.at(x, y, -deep * 0.3).box(cw * 0.8, ch * 0.74, 0.02));
				if (roll.chance(0.14)) m.as(SECOND).with(() => m.at(x - cw * 0.18, y, -deep * 0.25).box(cw * 0.4, ch * 0.74, 0.03));
			}
		}
		m.as(BODY);
		for (let i = 0; i <= nx; i++) m.with(() => m.at(-w / 2 + i * cw, 0, deep * 0.2).box(cw * 0.17, h, deep, 0.01));
		m.next();
		for (let j = 0; j <= ny; j++) m.with(() => m.at(0, -h / 2 + j * ch, deep * 0.25).box(w + cw * 0.1, ch * 0.22, deep * 1.05, 0.01));
	},
	pods(m, roll, w, h, unit) {
		const size = unit * roll.between(1.3, 1.9);
		const [nx, ny] = [Math.max(1, Math.round(w / size)), Math.max(3, Math.round(h / size))];
		const [cw, ch] = [w / nx, h / ny];
		const round = roll.chance(0.55);
		for (let i = 0; i < nx; i++) {
			for (let j = 0; j < ny; j++) {
				if (roll.chance(0.1)) continue;
				const out = roll.pick([0, 0.15, 0.3, 0.45]) * unit;
				m.as(roll.chance(0.04) ? ACCENT : roll.chance(0.3) ? SECOND : BODY).with(() => {
					m.at(-w / 2 + (i + 0.5) * cw, -h / 2 + (j + 0.5) * ch, out).box(cw * 0.93, ch * 0.9, unit * 0.9, unit * 0.06);
					if (round) {
						m.as(DARK).with(() => m.at(0, 0, unit * 0.44).turn('x', Math.PI / 2).lathe([[size * 0.2, 0], [size * 0.27, 0], [size * 0.27, 0.05 * unit], [size * 0.24, 0.07 * unit], [size * 0.2, 0.03 * unit]], 24));
						m.as(roll.chance(0.07) ? LAMP : GLASS).with(() => m.at(0, 0, unit * 0.455).turn('x', Math.PI / 2).cylinder(size * 0.21, 0.02, 24));
					} else m.as(roll.chance(0.05) ? LAMP : GLASS).with(() => m.at(0, 0, unit * 0.45).box(cw * 0.6, ch * 0.32, 0.03));
				});
			}
		}
	},
	bands(m, roll, w, h, unit) {
		const n = Math.round(h / (unit * roll.between(1.1, 1.8)));
		for (let j = 0; j < n; j++) {
			const y = -h / 2 + ((j + 0.5) * h) / n;
			m.as(BODY).with(() => m.at(0, y, unit * 0.16).box(w + unit * 0.2, (h / n) * 0.52, unit * 0.5, unit * 0.03));
			m.as(GLASS).with(() => m.at(0, y + (h / n) * 0.5, -unit * 0.08).box(w * 0.98, (h / n) * 0.5, 0.04));
			if (roll.chance(0.25)) m.as(roll.chance(0.3) ? LAMP : SECOND).with(() => m.at(roll.between(-0.4, 0.4) * w, y + (h / n) * 0.5, -unit * 0.04).box(w * roll.between(0.06, 0.2), (h / n) * 0.44, 0.05));
		}
	},
};

function block(m, roll, w, h, d, unit, kind) {
	m.as(BODY).box(w * 0.985, h, d * 0.985, 0.01);
	const other = roll.chance(0.5) ? kind : roll.pick(Object.keys(FACES));
	m.with(() => FACES[kind](m.at(0, 0, d / 2), roll, w * 0.94, h * 0.985, unit));
	m.with(() => FACES[other](m.turn('y', Math.PI / 2).at(0, 0, w / 2), roll, d * 0.94, h * 0.985, unit));
	m.with(() => FACES[other](m.turn('y', -Math.PI / 2).at(0, 0, w / 2), roll, d * 0.94, h * 0.985, unit));
}

export function tower(roll, { wide = false } = {}) {
	const m = new Mesh();
	const kind = roll.pick(Object.keys(FACES));
	const unit = roll.between(0.1, 0.17);
	const w = roll.between(0.55, 0.95);
	const d = roll.between(0.5, 0.9);
	const h = 3.4;
	if (roll.chance(0.2)) {
		// A round one.
		const r = w * 0.55;
		const n = Math.round(h / (unit * 1.1));
		const profile = [[0, -h / 2]];
		for (let j = 0; j < n; j++) {
			const y = -h / 2 + (j * h) / n;
			const s = h / n;
			profile.push([r, y], [r, y + s * 0.5], [r * 0.88, y + s * 0.52], [r * 0.88, y + s * 0.98]);
		}
		profile.push([0, h / 2]);
		m.as(BODY).lathe(profile, 72, { crease: 0.2 });
		m.as(SECOND);
		const fins = roll.int(8, 22);
		for (let i = 0; i < fins; i++) m.with(() => m.turn('y', (i / fins) * Math.PI * 2).at(0, 0, r).box(unit * 0.3, h, unit * 0.5, 0.01));
	} else {
		block(m, roll, w, h, d, unit, kind);
		// Walls that hold it, and steps in its outline.
		const side = roll.sign();
		const wall = w * roll.between(0.16, 0.34);
		m.as(SECOND).with(() => m.at(side * (w / 2 + wall / 2), roll.between(-0.1, 0.15), roll.between(-0.05, 0.05)).box(wall, h * roll.between(0.94, 1.08), d * roll.between(0.8, 1.15), 0.015));
		if (roll.chance(0.6)) m.as(BODY).with(() => m.at(-side * (w / 2 + wall * 0.4), -roll.between(0.1, 0.5), 0).box(wall * 0.8, h * 0.95, d * 0.8, 0.015));
		if (roll.chance(0.5)) m.as(SECOND).with(() => m.at(roll.between(-0.2, 0.2) * w, h / 2 + 0.08, 0).box(w * 0.4, 0.2, d * 0.5, 0.01));
	}
	// Others behind it.
	const others = wide ? roll.int(3, 6) : roll.int(0, 3);
	for (let i = 0; i < others; i++) {
		const side = i % 2 ? 1 : -1;
		const ow = roll.between(0.4, 1);
		const oh = roll.between(0.45, 0.9) * h;
		m.with(() => {
			m.at(side * (w * 0.7 + ow * 0.6 + (wide ? i * 0.55 : 0) + roll() * 0.5), (oh - h) / 2, -roll.between(0.9, 2.4));
			block(m, roll, ow, oh, roll.between(0.4, 0.8), unit * roll.between(0.9, 1.4), roll.pick(Object.keys(FACES)));
		});
	}
	return { mesh: m, made: made('concrete', { accent: 'paint' }), frame: { center: [0, 0, 0], radius: 1.35 } };
}
tower.look = (roll) => ({ yaw: roll.sign() * roll.between(0.02, 0.11), pitch: -roll.between(0.01, 0.07), fov: roll.between(18, 42), zoom: roll.between(0.95, 1.35), y: -roll.between(0, 0.35), x: roll.between(-0.22, 0.22), depth: [1.4, 3.4] });

// A wall from close by, nothing but its order.
export function facade(roll) {
	const m = new Mesh();
	const unit = roll.between(0.16, 0.34);
	FACES[roll.pick(['fins', 'slats', 'cells', 'pods', 'bands', 'cells', 'pods'])](m, roll, 4.4, 4.4, unit);
	m.as(BODY).with(() => m.at(0, 0, -0.35).box(4.6, 4.6, 0.3));
	return { mesh: m, made: made('concrete', { accent: 'paint' }), frame: { center: [0, 0, 0], radius: 1.15 } };
}
facade.look = (roll) => ({ yaw: roll.sign() * roll.between(0.05, 0.14), pitch: -roll.between(-0.03, 0.08), roll: roll.chance(0.4) ? roll.between(-0.08, 0.08) : 0, fov: roll.between(25, 50), zoom: roll.between(0.95, 1.5), depth: [1.5, 2.2] });

// A town of blocks from above.
export function town(roll, { wide = false } = {}) {
	const m = new Mesh();
	const noise = noiseOf(roll);
	const n = roll.int(9, 15);
	const size = 2.4 / n;
	const middle = [roll.between(-0.3, 0.3), roll.between(-0.3, 0.3)];
	const tall = roll.between(0.5, 1.1);
	const reach = wide ? 2.6 : 1;
	for (let i = 0; i < n * reach; i++) {
		for (let j = 0; j < n; j++) {
			const [x, z] = [-1.2 * reach + (i + 0.5) * size, -1.2 + (j + 0.5) * size];
			const far = Math.hypot((x - middle[0]) / reach, z - middle[1]);
			if (roll.chance(0.07)) continue;
			const h = 0.05 + tall * Math.max(0, 1 - far * 0.85) ** 2 * (0.35 + 0.9 * roll()) + 0.16 * noise(x * 3, z * 3) + (roll.chance(0.05) ? roll() * 0.4 : 0);
			const [w, d] = [size * roll.between(0.6, 0.92), size * roll.between(0.6, 0.92)];
			m.as(roll.chance(0.05) ? ACCENT : roll.chance(0.25) ? SECOND : BODY).with(() => {
				m.at(x, 0, z).turn('y', roll.chance(0.06) ? 0.4 : 0);
				m.with(() => m.at(0, h / 2, 0).box(w, h, d, 0.006));
				const floors = Math.floor(h / 0.045);
				if (roll.chance(0.55)) for (let k = 1; k < floors; k++) m.with(() => m.at(0, k * 0.045, 0).box(w * 1.05, 0.012, d * 1.05));
				m.next();
				if (roll.chance(0.5)) m.with(() => m.at(roll.between(-0.2, 0.2) * w, h + 0.02, 0).box(w * 0.4, 0.05, d * 0.45, 0.004));
				if (h > 0.45 && roll.chance(0.4)) m.as(METAL).with(() => m.at(0, h + 0.12, 0).cylinder(0.005, 0.24, 6));
			});
		}
	}
	m.as(GROUND).with(() => m.at(0, -0.01, 0).box(40, 0.02, 40));
	return { mesh: m, made: made('concrete', { accent: 'paint' }), frame: { center: [0, 0.15, 0], radius: 1.25 } };
}
town.look = (roll) => ({ yaw: roll.pick([0.125, 0.125, roll.between(0.02, 0.24)]), pitch: roll.between(0.07, 0.16), fov: roll.pick([8, 14, 32]), zoom: roll.between(0.85, 1.35), depth: [1.8, 2.6] });

// Stairs and terraces going nowhere.
export function stairs(roll) {
	const m = new Mesh();
	const count = roll.int(4, 8);
	let [x, y, z] = [0, 0, 0];
	let turn = roll.int(0, 3);
	for (let k = 0; k < count; k++) {
		const n = roll.int(5, 14);
		const [w, rise, run] = [roll.between(0.3, 0.7), roll.between(0.05, 0.08), roll.between(0.07, 0.11)];
		m.as(k % 3 === 2 && roll.chance(0.4) ? ACCENT : k % 2 ? SECOND : BODY).with(() => {
			m.at(x, y, z).turn('y', (turn * Math.PI) / 2);
			for (let i = 0; i < n; i++) m.with(() => m.at(0, i * rise + rise / 2 - 0.15, i * run).box(w, rise + 0.3, run, 0.006));
			m.next().with(() => m.at(0, n * rise - 0.08, n * run + w / 2 - run / 2).box(w * 1.12, 0.16, w * 1.12, 0.008));
			if (roll.chance(0.7)) m.next().with(() => m.at(w * 0.42, n * rise - 1.6, n * run + w / 2).box(0.1, 3.1, 0.1, 0.006));
			if (roll.chance(0.4)) m.next().with(() => m.at(roll.sign() * (w / 2 + 0.03), (n * rise) / 2 + 0.05, (n * run) / 2).box(0.05, n * rise + 0.5, n * run, 0.006));
		});
		const along = n * run + w / 2;
		x += Math.sin((turn * Math.PI) / 2) * along;
		z += Math.cos((turn * Math.PI) / 2) * along;
		y += n * rise;
		turn = (turn + roll.pick([1, 3, 1, 3, 0])) % 4;
	}
	for (let k = 0, all = roll.int(2, 5); k < all; k++) m.as(SECOND).with(() => m.at(x * roll(), y * roll() - 0.6, z * roll() - 0.3).box(roll.between(0.15, 0.6), roll.between(1, 3), roll.between(0.15, 0.6), 0.01));
	return { mesh: m, made: made('concrete', { accent: 'paint' }) };
}
stairs.look = (roll) => ({ yaw: roll(), pitch: roll.between(-0.05, 0.12), fov: roll.pick([10, 24, 40]), zoom: roll.between(1, 1.7), depth: [1.4, 1.6] });

// Lattice masts, with what hangs on them.
export function mast(roll, { wide = false } = {}) {
	const m = new Mesh();
	const bar = (a, b, r) => m.tube([a, b], r, 6, { caps: false });
	const lattice = (h, base, top) => {
		const levels = roll.int(8, 14);
		const corner = (t, k) => {
			const s = base + (top - base) * t ** 0.7;
			return [s * (k === 0 || k === 3 ? -1 : 1), t * h, s * (k < 2 ? -1 : 1)];
		};
		m.as(BODY);
		for (let j = 0; j < levels; j++) {
			const [a, b] = [j / levels, (j + 1) / levels];
			for (let k = 0; k < 4; k++) {
				bar(corner(a, k), corner(b, k), 0.014);
				bar(corner(b, k), corner(b, (k + 1) % 4), 0.007);
				bar(corner(a, k), corner(b, (k + 1) % 4), 0.006);
				if (roll.chance(0.7)) bar(corner(a, (k + 1) % 4), corner(b, k), 0.006);
			}
		}
	};
	const kind = roll.pick(['dish', 'arms', 'panels', 'arms', 'dish']);
	const count = wide ? 4 : roll.pick([1, 1, 2]);
	for (let n = 0; n < count; n++) {
		m.with(() => {
			m.at(n * roll.between(0.9, 1.5), 0, -n * roll.between(0.6, 1.4)).scale(1 - n * 0.12);
			const h = 2.6;
			lattice(h, roll.between(0.16, 0.34), 0.05);
			m.as(METAL).with(() => m.at(0, h + 0.2, 0).cylinder(0.012, 0.5, 8));
			if (roll.chance(0.7)) m.as(LAMP).with(() => m.at(0, h + 0.47, 0).sphere(0.03, 8));
			if (kind === 'arms') {
				for (const [y, w] of roll.pick([[[0.62, 0.7], [0.78, 0.9], [0.92, 0.55]], [[0.7, 0.95], [0.9, 0.6]], [[0.86, 1]]])) {
					for (const s of [-1, 1]) {
						m.as(BODY);
						bar([0, y * h + 0.1, 0], [s * w, y * h, 0], 0.012);
						bar([0, y * h - 0.05, 0.05], [s * w, y * h, 0], 0.01);
						bar([0, y * h - 0.05, -0.05], [s * w, y * h, 0], 0.01);
						for (let k = 1; k < 5; k++) bar([(s * w * k) / 5, y * h + 0.1 - k * 0.02, 0], [(s * w * (k + 0.5)) / 5, y * h - 0.04 + k * 0.009, 0.03], 0.005);
						m.as(SECOND).with(() => m.at(s * w, y * h - 0.1, 0).lathe([[0, -0.1], [0.02, -0.1], [0.035, -0.08], [0.015, -0.06], [0.035, -0.04], [0.015, -0.02], [0.035, 0], [0.015, 0.02], [0.03, 0.04], [0, 0.1]], 12));
						m.as(DARK).tube(curve([[s * w, y * h - 0.2, 0], [s * w + 2.4, y * h - 0.75, -1.2], [s * w + 5, y * h - 0.3, -2.4]], 14), 0.006, 5);
					}
				}
			} else if (kind === 'dish') {
				for (let k = 0, all = roll.int(2, 6); k < all; k++) {
					const r = roll.between(0.1, 0.34);
					const y = h * roll.between(0.35, 0.95);
					m.as(roll.chance(0.25) ? ACCENT : SECOND).with(() => {
						m.turn('y', roll() * 6.3).at(0, y, 0.12 + r * 0.3).turn('x', Math.PI / 2 + roll.between(-0.3, 0.2));
						m.lathe([[0, 0], [r * 0.5, r * 0.07], [r * 0.85, r * 0.22], [r, r * 0.34], [r * 1.02, r * 0.34], [r * 0.86, r * 0.17], [r * 0.5, 0.01], [0, -r * 0.06]], 40, { crease: 0.9 });
						m.as(METAL).tube([[0, 0, 0], [0, r * 0.7, 0]], 0.008, 6);
						m.as(DARK).with(() => m.at(0, r * 0.72, 0).cylinder(r * 0.1, r * 0.14, 14));
					});
				}
			} else {
				for (let k = 0; k < 9; k++) {
					const y = h * roll.pick([0.6, 0.74, 0.88]);
					m.as(k % 4 ? SECOND : ACCENT).with(() => m.turn('y', (k / 9) * 6.3 + y).at(0, y, 0.24).box(0.07, 0.34, 0.03, 0.006));
				}
			}
		});
	}
	return { mesh: m, made: made('matte', { second: 'smooth' }), frame: { center: [wide ? 1.4 : 0, 1.45, 0], radius: 1.5 } };
}
mast.look = (roll) => ({ yaw: roll(), pitch: -roll.between(0.01, 0.09), fov: roll.between(20, 48), zoom: roll.between(0.9, 1.45), y: roll.between(-0.25, 0.05), x: roll.between(-0.2, 0.2), depth: [1.6, 4] });

// Gates one behind the other, a light at the end.
export function gates(roll) {
	const m = new Mesh();
	const n = roll.int(6, 12);
	const shape = roll.pick(['box', 'box', 'arch', 'ring']);
	for (let i = 0; i < n; i++) {
		const z = -i * 0.5;
		m.as(i % 3 === 1 ? SECOND : BODY).with(() => {
			m.at(0, 0, z).turn('z', shape === 'ring' ? roll() * 6 : 0).scale(1 - i * roll.between(0, 0.01));
			const t = roll.between(0.1, 0.22);
			if (shape === 'box') {
				const [w, h] = [1, roll.between(1.2, 1.6)];
				for (const s of [-1, 1]) m.with(() => m.at((s * (w + t)) / 2, 0, 0).box(t, h + t * 2, 0.2, 0.01));
				for (const s of [-1, 1]) m.with(() => m.at(0, (s * (h + t)) / 2, 0).box(w, t, 0.2, 0.01));
			} else if (shape === 'arch') {
				m.with(() => m.at(0, 0.2, 0).turn('x', Math.PI / 2).lathe([[0.5, -0.1], [0.5 + t, -0.1], [0.5 + t, 0.1], [0.5, 0.1], [0.5, -0.1]], 40, { from: Math.PI, to: Math.PI * 2, crease: 0.2 }));
				for (const s of [-1, 1]) m.with(() => m.at(s * (0.5 + t / 2), -0.5, 0).box(t, 1.4, 0.2));
			} else {
				m.turn('x', Math.PI / 2).lathe([[0.55, -0.12], [0.55 + t, -0.12], [0.55 + t, 0.12], [0.55, 0.12], [0.55, -0.12]], 64, { crease: 0.2, from: roll.chance(0.5) ? 0.7 : 0, to: 6.283 });
			}
		});
		if (i === n - 2) m.as(LAMP).with(() => m.at(roll.between(-0.1, 0.1), roll.between(-0.2, 0.2), z - 0.3).box(roll.pick([0.05, 0.9, 0.3]), roll.pick([1.2, 0.06, 0.3]), 0.02));
	}
	if (shape !== 'ring') m.as(BODY).with(() => m.at(0, -0.85, -n * 0.25).box(6, 0.1, n * 0.6 + 3));
	return { mesh: m, made: made('concrete'), frame: { center: [0, 0, -0.8], radius: 1.2 } };
}
gates.look = (roll) => ({ yaw: roll.between(-0.03, 0.03), pitch: roll.between(-0.015, 0.03), roll: roll.chance(0.3) ? roll.between(-0.06, 0.06) : 0, fov: roll.between(40, 62), zoom: roll.between(1.05, 1.45), x: roll.between(-0.2, 0.2), depth: [1.6, roll.between(3, 5)] });
