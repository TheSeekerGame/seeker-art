// Signs and trims, all from one thing: the eye the Seeker looks with. Lids, a pupil, a
// needle, a thread. Each picture has a hand of its own that draws them; none of it is a letter.

import { dice, lerp } from './dice.js';

const PI = Math.PI;
export const MARKS = ['none', 'sign', 'few', 'seal', 'poles', 'large'];
export const TRIMS = ['none', 'foot', 'head', 'side', 'frame', 'horizon'];

// How this picture's eyes are drawn.
function handOf(roll) {
	return {
		long: roll.between(0.95, 1.5),
		lids: roll.pick(['both', 'both', 'upper', 'double', 'full']),
		pupil: roll.pick(['dot', 'dot', 'slit', 'ring', 'half', 'none']),
		needle: roll.chance(0.3),
		lean: roll.pick([0, 0, PI / 2, -0.35]),
		line: roll.between(0.1, 0.17),
	};
}

// One eye around 0,0, about `r` high and wide, `open` from 0 to 1.
function eye(c, r, hand, open, color) {
	const [w, h] = [r * hand.long, r * 0.92 * open];
	c.save();
	c.rotate(hand.lean);
	c.strokeStyle = c.fillStyle = color;
	c.lineWidth = r * hand.line;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	const lid = (k, s) => {
		c.moveTo(-w, 0);
		c.bezierCurveTo(-w * 0.45, -h * s * k * 1.25, w * 0.45, -h * s * k * 1.25, w, 0);
	};
	c.beginPath();
	if (hand.lids === 'full') {
		lid(1, 1);
		c.bezierCurveTo(w * 0.45, h * 1.25, -w * 0.45, h * 1.25, -w, 0);
		if (open > 0.3 && hand.pupil !== 'none') {
			const q = Math.min(r * 0.3, h * 0.5);
			c.moveTo(q, 0);
			c.arc(0, 0, q, 0, 2 * PI, true);
		}
		c.fill('evenodd');
	} else {
		lid(1, 1);
		if (hand.lids !== 'upper') lid(1, -1);
		if (hand.lids === 'double') lid(1.55, 1);
		c.stroke();
		const q = Math.min(r * 0.27, h * 0.52);
		if (open > 0.25) {
			c.beginPath();
			if (hand.pupil === 'dot') c.arc(0, 0, q, 0, 7), c.fill();
			else if (hand.pupil === 'ring') c.arc(0, 0, q, 0, 7), c.stroke();
			else if (hand.pupil === 'half') c.arc(0, 0, q * 1.15, 0, PI), c.fill();
			else if (hand.pupil === 'slit') c.ellipse(0, 0, q * 0.36, h * 0.72, 0, 0, 7), c.fill();
		}
	}
	c.beginPath();
	if (hand.needle) c.moveTo(0, -h - r * 0.25), c.lineTo(0, -h - r * 0.85);
	c.stroke();
	c.restore();
}

// A band `long` by `high`, from 0,0 to the right.
function band(c, roll, hand, long, high, color, second) {
	const kind = roll.pick(['blink', 'blink', 'strokes', 'thread', 'sleep', 'drift']);
	const mid = high / 2;
	c.strokeStyle = c.fillStyle = color;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	if (kind === 'blink' || kind === 'sleep' || kind === 'drift') {
		// Eyes that open and close along the way.
		const r = mid * (kind === 'drift' ? 0.7 : 0.92);
		const wide = kind === 'sleep' ? roll.between(4, 9) : hand.lean === PI / 2 ? 2.1 : 2 * hand.long * (kind === 'drift' ? 1.6 : 1.02);
		const n = Math.max(2, Math.round(long / (r * wide)));
		const [turns, off] = [roll.int(1, 4), roll() * 6.3];
		const odd = roll.int(0, n * 3);
		for (let i = 0; i < n; i++) {
			const t = (i + 0.5) / n;
			const open = 0.06 + 0.9 * (0.5 + 0.5 * Math.sin(t * turns * 2 * PI + off)) ** 0.8;
			c.save();
			c.translate(t * long, mid + (kind === 'drift' ? Math.sin(t * turns * 7 + off) * mid * 0.3 : 0));
			eye(c, r, { ...hand, needle: false }, open, i === odd ? second : color);
			c.restore();
		}
		if (kind === 'sleep') {
			c.lineWidth = high * 0.03;
			c.beginPath();
			for (let i = 0; i < n - 1; i++) {
				const [a, b] = [((i + 0.5) / n) * long + r * hand.long * 1.35, ((i + 1.5) / n) * long - r * hand.long * 1.35];
				if (b > a) c.moveTo(a, mid), c.lineTo(b, mid);
			}
			c.stroke();
		}
	} else if (kind === 'strokes') {
		// Strokes as by a brush, in a wind.
		const step = high * roll.between(0.1, 0.2);
		const [a, b, off] = [roll.between(0.6, 1.6), roll.between(2, 4), roll() * 9];
		for (let x = step; x < long - step; x += step * roll.between(0.75, 1.3)) {
			const k = x / high;
			const h = high * (0.3 + 0.66 * Math.abs(Math.sin(k * a * 0.5 + off) * Math.cos(k * 0.17 * b + off)));
			const lean = high * 0.3 * Math.sin(k * a * 0.35 + off * 2);
			c.beginPath();
			c.moveTo(x - high * 0.022, high);
			c.quadraticCurveTo(x, high - h * 0.6, x + lean, high - h);
			c.quadraticCurveTo(x + high * 0.05, high - h * 0.5, x + high * 0.03, high);
			c.fill();
		}
	} else {
		// One thread, and the knots it ties in itself.
		c.lineWidth = high * 0.055;
		c.beginPath();
		c.moveTo(0, mid);
		let x = 0;
		while (x < long - high * 1.6) {
			const go = Math.min(high * roll.between(0.5, 3.2), long - high * 1.3 - x);
			const y = mid + roll.between(-0.12, 0.12) * high;
			c.bezierCurveTo(x + go * 0.4, mid, x + go * 0.6, y, x + go, mid);
			x += go;
			const r = high * roll.between(0.22, 0.44);
			const up = roll.sign();
			c.bezierCurveTo(x + r * 1.7, mid, x + r * 1.5, mid - up * r * 2, x + r * 0.3, mid - up * r * 1.05);
			c.bezierCurveTo(x - r * 0.5, mid - up * r * 0.3, x + r * 0.5, mid, x + r * 1.5, mid);
			x += r * 1.5;
		}
		c.lineTo(long, mid);
		c.stroke();
	}
}

// Draws marks and trims over a picture of w by h pixels. `where` says what the layout left
// for them: { color, second, free: [x, y, w, h] in parts of the picture, from the top left }.
export function drawMarks(c, w, h, { mark, trim, seed, where }) {
	const short = Math.min(w, h);
	const roll = dice(`marks ${seed}`);
	const hand = handOf(roll);
	const { color, second } = where;
	const pad = short * (where.pad ?? 0.05);
	if (trim && trim !== 'none') {
		const t = dice(`trim ${seed}`);
		const high = short * t.pick([0.022, 0.03, 0.042, 0.06]);
		const put = (x, y, turn, long, size = high) => {
			c.save();
			c.translate(x, y);
			c.rotate(turn);
			band(c, dice(`band ${seed}`), hand, long, size, color, second);
			c.restore();
		};
		const inner = w - pad * 2;
		const part = t.pick([1, 1, 0.5, 0.3]);
		const from = t.chance(0.5) ? pad : w - pad - inner * part;
		if (trim === 'foot') put(from, h - pad - high, 0, inner * part);
		else if (trim === 'head') put(from, pad, 0, inner * part);
		else if (trim === 'side') put(w - pad, pad, PI / 2, (h - pad * 2) * part);
		else if (trim === 'horizon') put(0, h * t.pick([0.34, 0.6, 0.72]), 0, w);
		else {
			const thin = Math.min(high, short * 0.03);
			const a = pad * 0.7;
			const b = thin * 1.2;
			put(a + b, a, 0, w - 2 * (a + b), thin);
			put(w - a - b, h - a, PI, w - 2 * (a + b), thin);
			put(w - a, a + b, PI / 2, h - 2 * (a + b), thin);
			put(a, h - a - b, -PI / 2, h - 2 * (a + b), thin);
		}
	}
	if (!mark || mark === 'none') return;
	const tone = roll.chance(0.3) ? second : color;
	const [fx, fy, fw, fh] = where.free || [0, 0, 1, 1];
	const reach = (r) => r * Math.max(hand.long, 1.1) + (hand.needle ? r * 0.5 : 0);
	const draw = (x, y, r, open, ink = tone, own = hand) => {
		c.save();
		c.translate(x, y);
		eye(c, r, own, open, ink);
		c.restore();
	};
	const spot = (r, sx, sy) => [lerp(fx * w + pad + reach(r), (fx + fw) * w - pad - reach(r), sx), lerp(fy * h + pad + reach(r), (fy + fh) * h - pad - reach(r), sy)];
	const corner = roll.pick([[0, 0], [1, 0], [0, 1], [1, 1]]);
	if (mark === 'sign') {
		const r = short * roll.pick([0.018, 0.024, 0.034]);
		draw(...spot(r, ...corner), r, roll.between(0.5, 1));
	} else if (mark === 'few') {
		// The same one, falling asleep.
		const r = short * roll.pick([0.014, 0.019, 0.026]);
		const n = roll.int(2, 5);
		const down = roll.chance(0.5);
		const [x, y] = spot(r, ...corner);
		const step = reach(r) * roll.between(2.3, 3.2);
		for (let i = 0; i < n; i++) draw(x + (down ? 0 : (corner[0] ? -i : i) * step), y + (down ? (corner[1] ? -i : i) * step : 0), r, lerp(1, 0.08, i / (n - 1)), i ? color : tone);
	} else if (mark === 'seal') {
		const r = short * roll.between(0.04, 0.065);
		const [x, y] = spot(r, ...corner);
		c.fillStyle = second;
		c.beginPath();
		for (let i = 0; i <= 60; i++) {
			const a = (i / 60) * 2 * PI;
			const q = r * (1 + 0.035 * Math.sin(a * 3 + seed.length) + 0.02 * Math.sin(a * 7 + 1));
			c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
		}
		c.fill();
		c.globalCompositeOperation = 'destination-out';
		draw(x, y, r * 0.5, 0.85, '#000', { ...hand, needle: false });
		c.globalCompositeOperation = 'source-over';
	} else if (mark === 'poles') {
		const r = short * roll.pick([0.018, 0.026]);
		const across = roll.chance(0.5);
		for (const s of [0, 1]) draw(...(across ? spot(r, s, 0.5) : spot(r, 0.5, s)), r, s ? 0.1 : 0.9);
	} else {
		const r = Math.min(short * roll.between(0.13, 0.24), h * 0.3);
		draw(...spot(r, corner[0], roll.pick([0, 0.5, 1])), r, roll.between(0.6, 1), tone, { ...hand, line: hand.line * 0.42, lids: hand.lids === 'full' ? 'both' : hand.lids });
	}
}
