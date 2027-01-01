// How a picture is put together from one to three views and some flat color.
//
// Everything is measured in parts of the shorter side, from the lower left. A layout says
// what views it needs (`shots`: how wide and high, and their part in it) and what goes
// where, from the back to the front (`layers`).

import { lerp } from './dice.js';

const box = (x, y, w, h) => [x + w / 2, y + h / 2, w / 2, h / 2];
const ALL = [0, 0, 1, 1];

// Cuts an area into panels.
function cut(roll, area, least, out = []) {
	const [x, y, w, h] = area;
	const wide = w > h * roll.between(0.7, 1.4);
	const long = wide ? w : h;
	if (long < least * 2 || (out.length > 2 && roll.chance(0.14))) {
		out.push(area);
		return out;
	}
	const at = roll.pick([0.5, 0.382, 0.618, 0.333, 0.667, 0.28]);
	if (wide) {
		cut(roll, [x, y, w * at, h], least, out);
		cut(roll, [x + w * at, y, w * (1 - at), h], least, out);
	} else {
		cut(roll, [x, y, w, h * at], least, out);
		cut(roll, [x, y + h * at, w, h * (1 - at)], least, out);
	}
	return out;
}

export const LAYOUTS = {
	full: (roll, { w, h }) => ({ shots: [{ w, h }], layers: [{ shot: 0, box: box(0, 0, w, h) }] }),

	// A window in the paper, or several that look at the same thing.
	window(roll, { w, h, format }) {
		const kind = format === 'banner' ? roll.pick(['right', 'rights']) : roll.pick(['tall', 'wide', 'square', 'two', 'three', 'tall', 'square']);
		const edge = roll.chance(0.3) ? 0.0022 : 0;
		const round = roll.pick([0, 0, 0, 0.014, 0.05]);
		const open = (x, y, ww, hh) => ({ shots: [{ w: ww, h: hh }], layers: [{ shot: 0, box: box(x, y, ww, hh), edge, round }] });
		let out;
		if (kind === 'tall') {
			const [ww, hh] = [roll.between(0.3, 0.52), roll.between(0.7, 0.84)];
			out = open(roll.pick([0.08, (1 - ww) / 2, 0.92 - ww]), (1 - hh) * roll.pick([0.5, 0.5, 0.68]), ww, hh);
		} else if (kind === 'wide') {
			const hh = roll.between(0.3, 0.5);
			const m = roll.pick([0, 0.07]);
			out = open(m, lerp(0.1, 0.9 - hh, roll.pick([0.5, 0.75, 0.2])), 1 - m * 2, hh);
		} else if (kind === 'square') {
			const s = roll.between(0.62, 0.84);
			out = open((1 - s) / 2, (1 - s) * roll.pick([0.5, 0.5, 0.72]), s, s);
		} else if (kind === 'right') {
			const hh = roll.between(0.66, 0.86);
			const ww = roll.between(1.1, 2.1);
			out = open(w - ww - (1 - hh) / 2, (1 - hh) / 2, ww, hh);
		} else {
			// One view through several openings.
			const n = kind === 'two' ? 2 : kind === 'three' ? 3 : roll.int(3, 6);
			const gap = roll.pick([0.018, 0.035]);
			const hh = kind === 'rights' ? 0.76 : roll.between(0.5, 0.8);
			const ww = kind === 'rights' ? roll.between(1.6, 2.4) : 0.84;
			const x = kind === 'rights' ? w - ww - 0.12 : 0.08;
			const y = (1 - hh) / 2;
			const parts = Array.from({ length: n }, () => roll.between(0.5, 1.6));
			const sum = parts.reduce((a, b) => a + b, 0);
			const layers = [];
			let at = 0;
			parts.forEach((p, i) => {
				const pw = (p / sum) * (ww - gap * (n - 1));
				const shift = roll.chance(0.4) ? roll.between(-0.05, 0.05) : 0;
				layers.push({ shot: 0, box: box(x + at, y + shift, pw, hh), crop: [at / ww, 0, pw / ww, 1], edge, round });
				at += pw + gap;
				return i;
			});
			out = { shots: [{ w: ww, h: hh }], layers };
		}
		return { ...out, paper: true };
	},

	// Many panels on a sheet, parts of two or three views.
	sheet(roll, { w, h, format }) {
		const left = format === 'banner' ? w * roll.between(0.42, 0.55) : 0;
		const m = roll.pick([0, 0.04, 0.06]);
		const gap = roll.pick([0.006, 0.012, 0.02]);
		const panels = cut(roll, [left + m, m, w - left - m * 2, h - m * 2], roll.pick([0.16, 0.2, 0.26]));
		const n = panels.length > 5 ? 3 : 2;
		const layers = panels.map(([x, y, pw, ph], i) => {
			const b = box(x + gap / 2, y + gap / 2, pw - gap, ph - gap);
			if (roll.chance(0.13)) return { flat: roll.pick(['ink', 'accent', 'second', 'body']), box: b };
			const k = roll.pick([0.45, 0.7, 1]);
			const [cw, ch] = pw > ph ? [k, (k * ph) / pw] : [(k * pw) / ph, k];
			return { shot: i % n, box: b, crop: [roll() * (1 - cw), roll() * (1 - ch), cw, ch] };
		});
		return { shots: Array.from({ length: n }, () => ({ w: 1, h: 1 })), layers, paper: true, many: true };
	},

	// Two views and a cut between them.
	split(roll, { w, h }) {
		const a = roll.pick([1, -1, 0.45, -0.45, 2.2, -2.2, 0, 0.18]);
		const b = roll.between(-0.16, 0.16);
		const side = roll.sign();
		return { shots: [{ w, h }, { w, h }], layers: [{ shot: 0, box: box(0, 0, w, h) }, { shot: 1, box: box(0, 0, w, h), shape: 4, line: [a, b, side], shadow: roll.pick([0, 0.6]) }], many: true };
	},

	// Cut and torn pieces over each other.
	collage(roll, { w, h, format }) {
		const torn = roll.chance(0.5) ? roll.between(0.5, 1) : 0;
		const back = roll.chance(0.55);
		const layers = back ? [{ shot: 0, box: box(0, 0, w, h) }] : [];
		const from = format === 'banner' ? w * 0.45 : 0;
		const n = roll.int(2, 4);
		const blocks = roll.int(1, 3);
		for (let i = 0; i < blocks; i++) {
			const [bw, bh] = roll.pick([[roll.between(0.05, 0.16), roll.between(0.4, 1)], [roll.between(0.3, 0.9), roll.between(0.03, 0.12)], [roll.between(0.12, 0.34), roll.between(0.12, 0.34)]]);
			layers.push({ flat: roll.pick(['ink', 'accent', 'second', 'ground', 'accent']), box: box(from + roll() * (w - from - bw * 0.6), roll() * (h - bh * 0.6), bw, bh), torn: torn && roll.chance(0.5) ? torn : 0, turn: roll.chance(0.3) ? roll.between(-0.12, 0.12) : 0 });
		}
		for (let i = 0; i < n; i++) {
			const [bw, bh] = [roll.between(0.3, 0.72), roll.between(0.24, 0.7)];
			const k = roll.between(0.6, 1);
			const shot = back ? 1 + (i % 2) : i % 3;
			const [cw, ch] = bw > bh ? [k, (k * bh) / bw] : [(k * bw) / bh, k];
			layers.push({ shot, box: box(from + lerp(-0.08, w - from - bw + 0.08, roll()), lerp(-0.08, h - bh + 0.08, roll()), bw, bh), crop: [(1 - cw) * roll(), (1 - ch) * roll(), cw, ch], torn, shadow: torn ? roll.between(0.5, 1) : roll.pick([0, 0.5]), turn: roll.chance(0.5) ? roll.between(-0.14, 0.14) : 0 });
		}
		return { shots: [back ? { w, h } : { w: 1, h: 1 }, { w: 1, h: 1 }, { w: 1, h: 1 }], layers, paper: !back, many: true };
	},

	// Heavy bars, the view beside them.
	band(roll, { w, h, format }) {
		const t = roll.pick([0.09, 0.15, 0.22, 0.3]);
		const side = format === 'banner' ? roll.pick(['right', 'foot']) : roll.pick(['left', 'right', 'foot', 'top', 'foot', 'both']);
		const color = roll.pick(['ink', 'accent', 'ground', 'body', 'second', 'ink']);
		const layers = [{ shot: 0, box: box(0, 0, w, h) }];
		const thin = format === 'banner' ? t * 0.7 : t;
		const put = (x, y, bw, bh) => layers.push({ flat: color, box: box(x, y, bw, bh) });
		if (side === 'left' || side === 'both') put(0, 0, thin, h);
		if (side === 'right') put(w - thin, 0, thin, h);
		if (side === 'foot' || side === 'both') put(0, 0, w, thin * 0.8);
		if (side === 'top') put(0, h - thin * 0.8, w, thin * 0.8);
		if (roll.chance(0.45)) {
			const s = thin * roll.between(0.3, 0.8);
			layers.push({ flat: color === 'accent' ? 'ink' : 'accent', box: side === 'foot' || side === 'top' ? box(w * roll.pick([0.06, 0.7, 0.86]), side === 'foot' ? thin * 0.8 - s * 0.5 : h - thin * 0.8 - s * 0.5, s, s) : box(side === 'right' ? w - thin - s * 0.5 : thin - s * 0.5, h * roll.pick([0.08, 0.72, 0.86]), s, s) });
		}
		const free = side === 'left' || side === 'both' ? [0, 0, thin / w, 1] : side === 'right' ? [1 - thin / w, 0, thin / w, 1] : side === 'foot' ? [0, 1 - thin * 0.8, 1, thin * 0.8] : [0, 0, 1, thin * 0.8];
		return { shots: [{ w, h }], layers, bar: { color, free, thin } };
	},

	// One view cut into strips that slid.
	slices(roll, { w, h, format }) {
		const down = format === 'banner' ? true : roll.chance(0.55);
		const n = roll.pick([5, 7, 9, 13, 19, 27]);
		const much = roll.between(0.03, 0.17);
		const wave = roll.chance(0.4);
		const layers = [];
		for (let i = 0; i < n; i++) {
			const off = wave ? Math.sin((i / n) * 6.3 * roll.pick([1, 1]) + 1) * much : roll.chance(0.6) ? roll.between(-much, much) : 0;
			if (down) layers.push({ shot: 0, box: box((i * w) / n, 0, w / n + 0.0015, h), crop: [i / n, 0.1 + off * 0.5, 1 / n, 0.8] });
			else layers.push({ shot: 0, box: box(0, (i * h) / n, w, h / n + 0.0015), crop: [0.1 + off * 0.5, i / n, 0.8, 1 / n] });
		}
		return { shots: [down ? { w, h: h * 1.25 } : { w: w * 1.25, h }], layers };
	},

	// The same view drawn in another way, seen through an opening.
	lens(roll, { w, h, format }) {
		const layers = [{ shot: 0, box: box(0, 0, w, h) }];
		const edge = roll.pick([0, 0.002, 0.004]);
		const put = (x, y, bw, bh, shape = 0) => layers.push({ shot: 1, box: box(x, y, bw, bh), crop: [x / w, y / h, bw / w, bh / h], shape, edge, round: 0 });
		const kind = roll.pick(['half', 'circle', 'boxes', 'bars', 'box', 'half']);
		const cx = format === 'banner' ? w * 0.68 : 0.5;
		if (kind === 'half') {
			const t = format === 'banner' ? roll.between(0.55, 0.75) : roll.between(0.36, 0.64);
			roll.chance(0.65) || format === 'banner' ? put(w * t, 0, w * (1 - t), h) : put(0, 0, w, h * t);
		} else if (kind === 'circle') {
			const r = roll.between(0.2, 0.36);
			put(cx - r + roll.between(-0.1, 0.1), 0.5 - r + roll.between(-0.1, 0.1), r * 2, r * 2, 1);
		} else if (kind === 'box') {
			const [bw, bh] = [roll.between(0.3, 0.6), roll.between(0.3, 0.6)];
			put(cx - bw / 2 + roll.between(-0.12, 0.12), 0.5 - bh / 2 + roll.between(-0.12, 0.12), bw, bh);
		} else if (kind === 'boxes') {
			for (let i = 0, n = roll.int(3, 7); i < n; i++) {
				const [bw, bh] = [roll.between(0.08, 0.36), roll.between(0.06, 0.3)];
				put(Math.max(0, Math.min(w - bw, cx - 0.5 + roll() * (1 - bw))), roll() * (1 - bh), bw, bh);
			}
		} else {
			const n = roll.int(3, 7);
			for (let i = 0; i < n; i++) put(cx - 0.5 + (i + roll() * 0.3) / n, 0, roll.between(0.3, 0.7) / n, h);
		}
		return { shots: [{ w, h }, { w, h, same: true }], layers, many: true };
	},

	// Its two halves are one.
	twin(roll, { w, h }) {
		return { shots: [{ w: w / 2, h, side: roll.sign() * roll.between(0.3, 0.95) }], layers: [{ shot: 0, box: box(0, 0, w, h), mirror: 2 }] };
	},

	// A flat panel, and the thing standing out of it.
	figure(roll, { w, h, format }) {
		const cx = format === 'banner' ? w * roll.between(0.62, 0.76) : 0.5;
		const color = roll.pick(['accent', 'second', 'body', 'ink', 'accent']);
		const kind = format === 'face' ? 'circle' : roll.pick(['box', 'circle', 'bars', 'tall', 'box', 'ring']);
		const layers = [];
		const put = (bw, bh, x = cx, y = 0.5, more = {}) => layers.push({ flat: color, box: [x, y, bw / 2, bh / 2], ...more });
		if (kind === 'box') put(roll.between(0.5, 0.72), roll.between(0.5, 0.72));
		else if (kind === 'tall') put(roll.between(0.26, 0.4), 1);
		else if (kind === 'circle') {
			const r = roll.between(0.52, 0.78);
			put(r, r, cx, 0.5, { shape: 1 });
		} else if (kind === 'ring') {
			const r = roll.between(0.6, 0.86);
			put(r, r, cx, 0.5, { shape: 3 });
		} else for (let i = 0, n = roll.int(3, 8); i < n; i++) put(1 / n / roll.pick([1.6, 2.4, 4]), roll.between(0.4, 1), cx - 0.45 + ((i + 0.5) / n) * 0.9, roll.between(0.4, 0.6));
		layers.push({ shot: 0, box: box(0, 0, w, h) });
		return { shots: [{ w, h, alone: true }], layers, paper: true };
	},

	// The same thing again and again.
	echo(roll, { w, h }) {
		const n = roll.int(3, 6);
		const a = roll() * 6.3;
		const far = roll.between(0.05, 0.17);
		const layers = [];
		for (let i = n - 1; i >= 0; i--) layers.push({ shot: 0, box: [w / 2 + Math.cos(a) * far * (i - (n - 1) / 2), h / 2 + Math.sin(a) * far * (i - (n - 1) / 2), w / 2, h / 2], fade: i ? lerp(0.9, 0.35, i / n) : 1, soft: true });
		return { shots: [{ w, h, alone: true }], layers, paper: true };
	},

	// Cut in a circle out of the paper.
	disc(roll, { w, h, format }) {
		const r = format === 'face' ? 0.94 : roll.between(0.6, 0.86);
		const cx = format === 'banner' ? w * roll.between(0.66, 0.8) : 0.5 + (format === 'face' ? 0 : roll.pick([0, 0, 0.12, -0.12]));
		const layers = [{ shot: 0, box: [cx, 0.5, r / 2, r / 2], shape: 1, edge: roll.pick([0, 0, 0.003]) }];
		if (format !== 'face' && roll.chance(0.5)) layers.unshift({ flat: roll.pick(['ink', 'accent', 'second']), box: roll.pick([box(0, 0, w, h * 0.5), box(cx, 0, w - cx, h), [cx + 0.05, 0.46, r / 2, r / 2]]), shape: 0 });
		return { shots: [{ w: r, h: r }], layers, paper: true };
	},
};
export const LAYOUT_NAMES = Object.keys(LAYOUTS);
export { ALL };
