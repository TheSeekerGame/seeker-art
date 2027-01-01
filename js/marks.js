// Invented signs on a grid, and trims of small shapes that repeat. Never letters.

import { dice, lerp } from './dice.js';

// What a sign must not look like, turned any way: the letters and digits that are even on both sides.
const LETTERS = ['01110 10001 11111 10001 10001', '01110 11011 11111 11011 11011', '10001 10001 11111 10001 10001', '11011 11011 11111 11011 11011', '11111 00100 00100 00100 11111', '10001 11011 10101 10001 10001', '11011 11111 11111 10101 10101', '11111 10101 10101 10101 10101', '01110 10001 10001 10001 01110', '11111 10001 10001 10001 11111', '11111 11011 11011 11011 11111', '11111 00100 00100 00100 00100', '11111 01110 01110 01110 01110', '10001 10001 10001 10001 01110', '11011 11011 11011 11011 01110', '11011 11011 11011 11111 11111', '10001 10001 01010 01010 00100', '10001 10001 10101 11011 10001', '10101 10101 10101 10101 11111', '10001 01010 00100 01010 10001', '11011 11111 01110 11111 11011', '10001 01010 00100 00100 00100', '11011 11111 01110 01110 01110', '01110 10001 01110 10001 01110', '11111 10001 11111 10001 11111', '11011 01110 00100 01110 11011'].map((t) => t.split(' ').map((row) => [...row].map(Number)));
const turned = (g) => g[0].map((_, j) => g.map((row) => row[j]).reverse());

function reads(g) {
	const n = g.length;
	for (let turn = 0, t = g; turn < 4; turn++, t = turned(t)) {
		for (const letter of LETTERS) {
			let off = 0;
			for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (t[i][j] !== letter[Math.floor((i + 0.5) * 5 / n)][Math.floor((j + 0.5) * 5 / n)]) off++;
			if (off <= n * n * 0.2) return true;
		}
	}
	return false;
}

function pieces(g) {
	const left = new Set(g.flatMap((row, i) => row.flatMap((v, j) => (v ? [i * 9 + j] : []))));
	let n = 0;
	for (const first of left) {
		n++;
		const next = [first];
		while (next.length) {
			const k = next.pop();
			if (left.delete(k)) next.push(k + 1, k - 1, k + 9, k - 9);
		}
	}
	return n;
}

// Rows of 0 and 1. Mirrored or not, never turned.
export function sign(roll, n = 5) {
	for (let tries = 0; tries < 40; tries++) {
		const way = n < 5 ? 'no' : roll.pick(['x', 'x', 'both']);
		const full = roll.between(0.38, 0.62);
		const g = Array.from({ length: n }, () => Array.from({ length: n }, () => (roll() < full ? 1 : 0)));
		for (let i = 0; i < n; i++) {
			for (let j = 0; j < n; j++) {
				if (way === 'x' || way === 'both') g[i][n - 1 - j] = g[i][j];
				if (way === 'y' || way === 'both') g[n - 1 - i][j] = g[i][j];
			}
		}
		// Every row and column has something, and it is mostly one piece.
		const count = g.flat().reduce((a, b) => a + b, 0);
		if (count < n * n * 0.3 || count > n * n * 0.78) continue;
		// A full stroke along a small grid makes a letter of it.
		if (n < 6 && (g.some((row) => !row.includes(0)) || g[0].some((_, j) => g.every((row) => row[j])))) continue;
		if (g.some((row) => !row.includes(1)) || g[0].some((_, j) => !g.some((row) => row[j]))) continue;
		// A letter is one piece, so a small sign is two or more.
		if (n < 5 ? pieces(g) < 2 : reads(g)) continue;
		return g;
	}
	return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => ((i * j + i + j) % 3 ? 1 : 0)));
}

// Draws a sign into a square of `size` at x, y.
export function drawSign(c, g, x, y, size, { look = 'joined', color, line = 0.18 }) {
	const n = g.length;
	const s = size / n;
	const on = (i, j) => i >= 0 && j >= 0 && i < n && j < n && g[i][j] === 1;
	c.fillStyle = c.strokeStyle = color;
	if (look === 'outline') {
		c.lineWidth = Math.max(0.75, s * line);
		c.lineCap = 'square';
		c.beginPath();
		for (let i = 0; i < n; i++) {
			for (let j = 0; j < n; j++) {
				if (!on(i, j)) continue;
				const [a, b] = [x + j * s, y + i * s];
				if (!on(i - 1, j)) c.moveTo(a, b), c.lineTo(a + s, b);
				if (!on(i + 1, j)) c.moveTo(a, b + s), c.lineTo(a + s, b + s);
				if (!on(i, j - 1)) c.moveTo(a, b), c.lineTo(a, b + s);
				if (!on(i, j + 1)) c.moveTo(a + s, b), c.lineTo(a + s, b + s);
			}
		}
		c.stroke();
		return;
	}
	c.beginPath();
	for (let i = 0; i < n; i++) {
		for (let j = 0; j < n; j++) {
			if (!on(i, j)) continue;
			const [a, b] = [x + j * s, y + i * s];
			if (look === 'dots') c.moveTo(a + s * 0.92, b + s / 2), c.arc(a + s / 2, b + s / 2, s * 0.42, 0, 7);
			else if (look === 'apart') c.rect(a + s * 0.09, b + s * 0.09, s * 0.82, s * 0.82);
			else if (look === 'round') {
				// Joined, its outer corners round.
				const r = s * 0.5;
				const k = [!on(i - 1, j) && !on(i, j - 1), !on(i - 1, j) && !on(i, j + 1), !on(i + 1, j) && !on(i, j + 1), !on(i + 1, j) && !on(i, j - 1)].map((free) => (free ? r : 0));
				c.roundRect(a, b, s + 0.3, s + 0.3, k);
			} else c.rect(a, b, s + 0.3, s + 0.3);
		}
	}
	c.fill();
}

const LOOKS = ['joined', 'round', 'round', 'apart', 'dots', 'outline'];
export const MARKS = ['none', 'corner', 'stamp', 'column', 'row', 'field', 'big'];
export const TRIMS = ['none', 'border', 'foot', 'side', 'pair', 'middle'];

// A strip of a repeating shape, `long` by `high`, from 0,0 to the right.
function strip(c, roll, long, high, color, second) {
	const kind = roll.pick(['grid', 'grid', 'grid', 'teeth', 'waves', 'checker', 'steps', 'bars', 'beads', 'chevron']);
	c.fillStyle = c.strokeStyle = color;
	const fit = (w) => {
		const n = Math.max(1, Math.round(long / w));
		return [n, long / n];
	};
	if (kind === 'grid') {
		const rows = roll.int(4, 7);
		const s = high / rows;
		const cols = roll.int(3, 6);
		const g = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (roll.chance(0.5) ? 1 : 0)));
		const look = roll.pick(['joined', 'round', 'apart', 'dots']);
		const wide = cols * 2 - 2;
		const all = Array.from({ length: Math.ceil(long / s / wide) * wide }, (_, k) => {
			const q = k % wide;
			return g.map((row) => row[q < cols ? q : wide - q]);
		});
		const on = (i, j) => all[j]?.[i] === 1;
		c.beginPath();
		all.forEach((col, j) => col.forEach((v, i) => {
			if (!v || (j + 1) * s > long + 1) return;
			const [a, b] = [j * s, i * s];
			if (look === 'dots') c.moveTo(a + s * 0.9, b + s / 2), c.arc(a + s / 2, b + s / 2, s * 0.4, 0, 7);
			else if (look === 'apart') c.rect(a + s * 0.1, b + s * 0.1, s * 0.8, s * 0.8);
			else if (look === 'round') c.roundRect(a, b, s + 0.3, s + 0.3, [!on(i - 1, j) && !on(i, j - 1), !on(i - 1, j) && !on(i, j + 1), !on(i + 1, j) && !on(i, j + 1), !on(i + 1, j) && !on(i, j - 1)].map((f) => (f ? s / 2 : 0)));
			else c.rect(a, b, s + 0.3, s + 0.3);
		}));
		c.fill();
	} else if (kind === 'teeth') {
		const [n, w] = fit(high * roll.pick([0.5, 1, 1.4]));
		c.beginPath();
		for (let i = 0; i < n; i++) c.moveTo(i * w, high), c.lineTo((i + 0.5) * w, 0), c.lineTo((i + 1) * w, high);
		c.fill();
	} else if (kind === 'waves') {
		const [n, w] = fit(high * 1.2);
		const lines = roll.int(2, 4);
		c.lineWidth = (high / lines) * 0.34;
		for (let k = 0; k < lines; k++) {
			c.beginPath();
			for (let i = 0; i <= n * 12; i++) c.lineTo((i / 12) * w, ((k + 0.5) * high) / lines + Math.sin((i / 12) * 6.283) * (high / lines) * 0.3);
			c.stroke();
		}
	} else if (kind === 'checker') {
		const rows = roll.int(2, 4);
		const [n, w] = fit(high / rows);
		for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) if ((i + j) % 2) c.fillRect(i * w, (j * high) / rows, w + 0.2, high / rows + 0.2);
	} else if (kind === 'steps') {
		const [n, w] = fit(high * 1.6);
		const k = 4;
		for (let i = 0; i < n; i++) for (let j = 0; j < k * 2; j++) {
			const h = (j < k ? j + 1 : k * 2 - j) / k;
			c.fillRect((i + j / (k * 2)) * w, high * (1 - h), w / (k * 2) + 0.3, high * h);
		}
	} else if (kind === 'bars') {
		for (let x = 0; x < long; ) {
			const w = high * roll.pick([0.05, 0.05, 0.1, 0.18, 0.3]);
			if (x + w > long) break;
			c.fillStyle = roll.chance(0.07) ? second : color;
			c.fillRect(x, 0, w, high);
			x += w + high * roll.pick([0.06, 0.1, 0.2]);
		}
	} else if (kind === 'beads') {
		const [n, w] = fit(high * 0.9);
		for (let i = 0; i < n; i++) {
			c.beginPath();
			c.arc((i + 0.5) * w, high / 2, i % 3 === 1 ? high * 0.38 : high * 0.16, 0, 7);
			i % 3 === 1 ? ((c.lineWidth = high * 0.1), c.stroke()) : c.fill();
		}
	} else {
		const [n, w] = fit(high * 0.7);
		c.lineWidth = w * 0.3;
		for (let i = 0; i < n; i++) {
			c.beginPath();
			c.moveTo((i + 0.2) * w, 0);
			c.lineTo((i + 0.8) * w, high / 2);
			c.lineTo((i + 0.2) * w, high);
			c.stroke();
		}
	}
}

// Draws marks and trims over a picture of w by h pixels. `where` says what the layout left
// for them: { color, second, free: [x, y, w, h] in parts of the picture, from the top left }.
export function drawMarks(c, w, h, { mark, trim, seed, where }) {
	const short = Math.min(w, h);
	const roll = dice(`marks ${seed}`);
	const { color, second } = where;
	const pad = short * (where.pad ?? 0.05);
	if (trim && trim !== 'none') {
		const t = dice(`trim ${seed}`);
		const high = short * t.pick([0.018, 0.028, 0.045, 0.07]);
		const pattern = `strip ${seed}`;
		const put = (x, y, turn, long, flip = false) => {
			c.save();
			c.translate(x, y);
			c.rotate(turn);
			if (flip) c.translate(0, high), c.scale(1, -1);
			strip(c, dice(pattern), long, high, color, second);
			c.restore();
		};
		if (trim === 'border') {
			const thin = Math.min(high, short * 0.036);
			const k = thin / high;
			const side = (x, y, turn, long) => {
				c.save();
				c.translate(x, y);
				c.rotate(turn);
				c.scale(k, k);
				strip(c, dice(pattern), long / k, high, color, second);
				c.restore();
			};
			const [a, b] = [pad * 0.7, thin * 1.5];
			side(a + b, a, 0, w - 2 * (a + b));
			side(w - a - b, h - a, Math.PI, w - 2 * (a + b));
			side(w - a, a + b, Math.PI / 2, h - 2 * (a + b));
			side(a, h - a - b, -Math.PI / 2, h - 2 * (a + b));
			c.fillStyle = color;
			for (const [x, y] of [[a, a], [w - a - thin, a], [a, h - a - thin], [w - a - thin, h - a - thin]]) c.fillRect(x + thin * 0.2, y + thin * 0.2, thin * 0.6, thin * 0.6);
		} else if (trim === 'foot') put(pad, h - pad - high, 0, w - pad * 2);
		else if (trim === 'side') put(w - pad, pad, Math.PI / 2, h - pad * 2);
		else if (trim === 'pair') {
			put(pad, pad, 0, w - pad * 2);
			put(pad, h - pad - high, 0, w - pad * 2, true);
		} else put(0, h * t.pick([0.3, 0.62, 0.7]), 0, w);
	}
	if (!mark || mark === 'none') return;
	const n = roll.pick([3, 4, 5, 5, 6, 7]);
	// The smallest stay loose dots: joined they would read as letters.
	const look = n < 5 ? roll.pick(['apart', 'dots']) : roll.pick(LOOKS);
	const tone = roll.chance(0.3) ? second : color;
	const [fx, fy, fw, fh] = where.free || [0, 0, 1, 1];
	const spot = (size, sx, sy) => [lerp(fx * w + pad, (fx + fw) * w - pad - size, sx), lerp(fy * h + pad, (fy + fh) * h - pad - size, sy)];
	const corner = roll.pick([[0, 0], [1, 0], [0, 1], [1, 1]]);
	if (mark === 'corner') {
		const size = short * roll.pick([0.035, 0.05, 0.07]);
		const count = roll.int(1, 4);
		const down = roll.chance(0.4);
		const [x, y] = spot(size, ...corner);
		for (let i = 0; i < count; i++) {
			const k = i * size * 1.35;
			drawSign(c, sign(roll, n), x + (down ? 0 : corner[0] ? -k : k), y + (down ? (corner[1] ? -k : k) : 0), size, { look, color: i === 0 ? tone : color });
		}
	} else if (mark === 'stamp') {
		const size = short * roll.between(0.1, 0.17);
		const [x, y] = spot(size, ...corner);
		c.save();
		c.translate(x + size / 2, y + size / 2);
		c.rotate(roll.pick([0, 0, 0.1, -0.14]));
		c.strokeStyle = second;
		c.lineWidth = size * 0.045;
		const frame = roll.pick(['circle', 'box', 'solid']);
		c.beginPath();
		frame === 'circle' ? c.arc(0, 0, size * 0.5, 0, 7) : c.roundRect(-size / 2, -size / 2, size, size, size * roll.pick([0, 0.12]));
		frame === 'solid' ? ((c.fillStyle = second), c.fill()) : c.stroke();
		if (frame === 'solid') c.globalCompositeOperation = 'destination-out';
		drawSign(c, sign(roll, Math.max(4, n)), -size * 0.29, -size * 0.29, size * 0.58, { look: look === 'outline' ? 'joined' : look, color: second });
		c.restore();
	} else if (mark === 'column' || mark === 'row') {
		// Apart, so that they never make a line of writing.
		const size = short * roll.pick([0.032, 0.042, 0.055]);
		const count = roll.int(3, 9);
		const [x, y] = spot(size, ...corner);
		const step = size * roll.pick([2, 2.6, 3.4]);
		for (let i = 0; i < count; i++) {
			if (mark === 'column') {
				if (i * step > h * 0.86 || roll.chance(0.1)) continue;
				drawSign(c, sign(roll, n), x, y + (corner[1] ? -i : i) * step, size, { look, color: i % 5 === 2 ? tone : color });
			} else {
				if (i * step > w * 0.86 || roll.chance(0.1)) continue;
				drawSign(c, sign(roll, n), x + (corner[0] ? -i : i) * step, y, size, { look, color: i % 5 === 2 ? tone : color });
			}
		}
	} else if (mark === 'field') {
		// A page of them, bent.
		const size = short * roll.pick([0.02, 0.028, 0.04]);
		const [bw, bh] = [short * roll.between(0.3, 0.5), short * roll.between(0.2, 0.55)];
		const [x, y] = [lerp(fx * w + pad, (fx + fw) * w - pad - bw, corner[0]), lerp(fy * h + pad, (fy + fh) * h - pad - bh, corner[1])];
		const [a, b] = [roll.between(1, 4), roll() * 6];
		const bend = size * roll.pick([0, 0.6, 1.4]);
		const few = Array.from({ length: roll.int(4, 9) }, () => sign(roll, n));
		const step = size * 1.34;
		for (let i = 0; i * step < bh - size; i++) {
			for (let j = 0; j * step < bw - size; j++) {
				const k = few[Math.floor(roll() * few.length)];
				if (roll.chance(0.07)) continue;
				drawSign(c, k, x + j * step + bend * Math.sin(i * 0.5 * a * 0.4 + b), y + i * step + bend * Math.sin(j * 0.4 * a * 0.5 + b * 2), size, { look, color: tone });
			}
		}
	} else if (mark === 'big') {
		const size = Math.min(short * roll.between(0.3, 0.46), h * 0.7);
		const [x, y] = spot(size, corner[0], roll.pick([0, 0.5, 1]));
		drawSign(c, sign(roll, roll.pick([5, 7, 9])), x, y, size, { look, color: tone, line: 0.1 });
	}
}
