// Builds models out of triangles. A model is drawn with a pen that has a place, a turn, and
// a material; every part also has a number of its own, by which lines are drawn around it.

// Materials. What color they have is up to the picture.
export const BODY = 0;
export const SECOND = 1;
export const ACCENT = 2;
export const DARK = 3;
export const METAL = 4;
export const GLASS = 5;
export const LAMP = 6;
// The floor or wall a thing stands against: seen only by the shadows on it.
export const GROUND = 7;

const SIZE = 10;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => {
	const l = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};
export const vec = { cross, sub, add, times, dot, unit };

export class Mesh {
	constructor() {
		this.data = new Float32Array(SIZE * 4096);
		this.index = new Uint32Array(3 * 8192);
		this.count = 0;
		this.length = 0;
		this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
		this.stack = [];
		this.material = BODY;
		this.part = 0;
	}

	// --- Where the pen is ------------------------------------------------------------

	with(fn) {
		this.stack.push(this.m);
		this.m = [...this.m];
		fn(this);
		this.m = this.stack.pop();
		return this;
	}

	at(x, y, z) {
		const m = this.m;
		for (let i = 0; i < 3; i++) m[9 + i] += m[i] * x + m[3 + i] * y + m[6 + i] * z;
		return this;
	}

	turn(axis, angle) {
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		const m = this.m;
		const [a, b] = axis === 'x' ? [3, 6] : axis === 'y' ? [6, 0] : [0, 3];
		for (let i = 0; i < 3; i++) {
			const [p, q] = [m[a + i], m[b + i]];
			m[a + i] = p * c + q * s;
			m[b + i] = q * c - p * s;
		}
		return this;
	}

	scale(x, y = x, z = x) {
		const m = this.m;
		for (let i = 0; i < 3; i++) {
			m[i] *= x;
			m[3 + i] *= y;
			m[6 + i] *= z;
		}
		return this;
	}

	// Looks along `to`: what was up (y) now points there.
	aim(to) {
		const y = unit(to);
		const x = unit(cross(Math.abs(y[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], y));
		const z = cross(x, y);
		const m = this.m;
		const c = m.slice(0, 9);
		for (let i = 0; i < 3; i++) {
			m[i] = c[i] * x[0] + c[3 + i] * x[1] + c[6 + i] * x[2];
			m[3 + i] = c[i] * y[0] + c[3 + i] * y[1] + c[6 + i] * y[2];
			m[6 + i] = c[i] * z[0] + c[3 + i] * z[1] + c[6 + i] * z[2];
		}
		return this;
	}

	as(material) {
		this.material = material;
		this.part++;
		return this;
	}

	next() {
		this.part++;
		return this;
	}

	// --- Points and faces --------------------------------------------------------------

	point(x, y, z, nx, ny, nz, u = 0, v = 0) {
		if ((this.count + 1) * SIZE > this.data.length) this.grow();
		const m = this.m;
		const d = this.data;
		const o = this.count * SIZE;
		d[o] = m[0] * x + m[3] * y + m[6] * z + m[9];
		d[o + 1] = m[1] * x + m[4] * y + m[7] * z + m[10];
		d[o + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
		// Normals go by the inverse of the scale; for turns and even scales it is the same.
		const kx = nx / (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]);
		const ky = ny / (m[3] * m[3] + m[4] * m[4] + m[5] * m[5]);
		const kz = nz / (m[6] * m[6] + m[7] * m[7] + m[8] * m[8]);
		const a = m[0] * kx + m[3] * ky + m[6] * kz;
		const b = m[1] * kx + m[4] * ky + m[7] * kz;
		const c = m[2] * kx + m[5] * ky + m[8] * kz;
		const l = Math.sqrt(a * a + b * b + c * c) || 1;
		d[o + 3] = a / l;
		d[o + 4] = b / l;
		d[o + 5] = c / l;
		d[o + 6] = this.material;
		d[o + 7] = this.part;
		d[o + 8] = u;
		d[o + 9] = v;
		return this.count++;
	}

	grow() {
		const more = new Float32Array(this.data.length * 2);
		more.set(this.data);
		this.data = more;
	}

	face(a, b, c) {
		if (this.length + 3 > this.index.length) {
			const more = new Uint32Array(this.index.length * 2);
			more.set(this.index);
			this.index = more;
		}
		this.index[this.length++] = a;
		this.index[this.length++] = b;
		this.index[this.length++] = c;
	}

	quad(a, b, c, d) {
		this.face(a, b, c);
		this.face(a, c, d);
	}

	// A flat polygon, its corners in order.
	flat(points) {
		const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
		const ids = points.map((p, i) => this.point(p[0], p[1], p[2], n[0], n[1], n[2], i & 1, i >> 1));
		for (let i = 2; i < ids.length; i++) this.face(ids[0], ids[i - 1], ids[i]);
		return this;
	}

	// --- Shapes ------------------------------------------------------------------------

	// A box around the pen, with its edges cut off a little so that they catch the light.
	box(w, h, d, bevel = 0) {
		const size = [w / 2, h / 2, d / 2];
		const b = Math.min(bevel, size[0] * 0.9, size[1] * 0.9, size[2] * 0.9);
		const at = [0, 0, 0];
		const n = [0, 0, 0];
		const put = (u, v) => this.point(at[0], at[1], at[2], n[0], n[1], n[2], u, v);
		// The six sides.
		for (let k = 0; k < 3; k++) {
			const [i, j] = [(k + 1) % 3, (k + 2) % 3];
			for (let s = -1; s <= 1; s += 2) {
				n[0] = n[1] = n[2] = 0;
				n[k] = s;
				at[k] = s * size[k];
				const ids = [];
				for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
					at[i] = p * (size[i] - b);
					at[j] = q * (size[j] - b);
					ids.push(put((p + 1) / 2, (q + 1) / 2));
				}
				s > 0 ? this.quad(ids[0], ids[1], ids[2], ids[3]) : this.quad(ids[3], ids[2], ids[1], ids[0]);
			}
			if (!b) continue;
			// The edges along this side's direction.
			for (let p = -1; p <= 1; p += 2) {
				for (let q = -1; q <= 1; q += 2) {
					n[k] = 0;
					n[i] = p * Math.SQRT1_2;
					n[j] = q * Math.SQRT1_2;
					const ids = [];
					for (const [side, t] of [[0, -1], [1, -1], [1, 1], [0, 1]]) {
						at[i] = p * (size[i] - (side ? b : 0));
						at[j] = q * (size[j] - (side ? 0 : b));
						at[k] = t * (size[k] - b);
						ids.push(put(0, 0));
					}
					p * q > 0 ? this.quad(ids[0], ids[1], ids[2], ids[3]) : this.quad(ids[3], ids[2], ids[1], ids[0]);
				}
			}
		}
		if (!b) return this;
		for (let c = 0; c < 8; c++) {
			const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
			for (let i = 0; i < 3; i++) n[i] = s[i] * 0.577;
			const ids = [0, 1, 2].map((k) => {
				for (let i = 0; i < 3; i++) at[i] = s[i] * (size[i] - (i === k ? 0 : b));
				return put(0, 0);
			});
			s[0] * s[1] * s[2] > 0 ? this.face(ids[0], ids[1], ids[2]) : this.face(ids[2], ids[1], ids[0]);
		}
		return this;
	}

	// A shape turned on a lathe around y. `profile` is [radius, height] from bottom to top;
	// corners sharper than `crease` stay corners.
	lathe(profile, around = 48, { crease = 0.55, wave = null, from = 0, to = Math.PI * 2 } = {}) {
		const normals = [];
		for (let i = 0; i < profile.length - 1; i++) {
			const [r0, y0] = profile[i];
			const [r1, y1] = profile[i + 1];
			const l = Math.hypot(r1 - r0, y1 - y0) || 1;
			normals.push([(y1 - y0) / l, -(r1 - r0) / l]);
		}
		const meet = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > Math.cos(crease) ? unit([a[0] + b[0], a[1] + b[1], 0]) : null);
		for (let i = 0; i < normals.length; i++) {
			const ends = [[profile[i], meet(normals[i - 1], normals[i]) || normals[i]], [profile[i + 1], meet(normals[i], normals[i + 1]) || normals[i]]];
			const ids = [[], []];
			for (let k = 0; k < 2; k++) {
				const [[radius, y], n] = ends[k];
				for (let j = 0; j <= around; j++) {
					const a = from + ((to - from) * j) / around;
					const [c, s] = [Math.cos(a), Math.sin(a)];
					const q = wave ? radius * wave(a, y, radius) : radius;
					ids[k].push(this.point(q * c, y, q * s, n[0] * c, n[1], n[0] * s, j / around, y));
				}
			}
			for (let j = 0; j < around; j++) this.quad(ids[0][j], ids[1][j], ids[1][j + 1], ids[0][j + 1]);
		}
		return this;
	}

	cylinder(r, h, around = 40, bevel = 0) {
		const b = Math.min(bevel, r * 0.5, h * 0.4);
		const y = h / 2;
		return this.lathe(b ? [[0, -y], [r - b, -y], [r, -y + b], [r, y - b], [r - b, y], [0, y]] : [[0, -y], [r, -y], [r, y], [0, y]], around);
	}

	// A pipe with an open end, `wall` thick.
	pipe(r, h, wall, around = 48) {
		const y = h / 2;
		const b = wall * 0.25;
		return this.lathe([[r - wall, y], [r - wall, -y], [r - b, -y], [r, -y + b], [r, y - b], [r - b, y], [r - wall, y]], around);
	}

	sphere(r, rows = 24, { shape = null } = {}) {
		const around = rows * 2;
		const first = this.count;
		for (let i = 0; i <= rows; i++) {
			const t = (i / rows) * Math.PI;
			for (let j = 0; j <= around; j++) {
				const a = (j / around) * Math.PI * 2;
				const n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
				const q = shape ? shape(n) * r : r;
				this.point(n[0] * q, n[1] * q, n[2] * q, n[0], n[1], n[2], j / around, i / rows);
			}
		}
		const w = around + 1;
		for (let i = 0; i < rows; i++) for (let j = 0; j < around; j++) this.quad(first + i * w + j, first + i * w + j + 1, first + (i + 1) * w + j + 1, first + (i + 1) * w + j);
		if (shape) this.smooth(first, rows + 1, w, true, true);
		return this;
	}

	torus(R, r, around = 64, across = 20, { from = 0, to = Math.PI * 2 } = {}) {
		const first = this.count;
		for (let i = 0; i <= around; i++) {
			const a = from + ((to - from) * i) / around;
			for (let j = 0; j <= across; j++) {
				const b = (j / across) * Math.PI * 2;
				const q = R + r * Math.cos(b);
				this.point(q * Math.cos(a), r * Math.sin(b), q * Math.sin(a), Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a), i / around, j / across);
			}
		}
		const w = across + 1;
		for (let i = 0; i < around; i++) for (let j = 0; j < across; j++) this.quad(first + i * w + j, first + i * w + j + 1, first + (i + 1) * w + j + 1, first + (i + 1) * w + j);
		return this;
	}

	// A tube along points. `radius` is a number or a function of how far along, 0 to 1.
	tube(points, radius, around = 14, { caps = true, flat = 1 } = {}) {
		const n = points.length;
		const size = typeof radius === 'function' ? radius : () => radius;
		let side = null;
		const first = this.count;
		const ends = [];
		for (let i = 0; i < n; i++) {
			const ahead = unit(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]));
			side = side ? unit(sub(side, times(ahead, dot(side, ahead)))) : unit(cross(Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], ahead));
			const up = cross(ahead, side);
			const r = size(i / (n - 1));
			const p = points[i];
			for (let j = 0; j <= around; j++) {
				const a = (j / around) * Math.PI * 2;
				const [c, s] = [Math.cos(a), Math.sin(a) * flat];
				const q = Math.sin(a) / (flat || 1);
				this.point(p[0] + (side[0] * c + up[0] * s) * r, p[1] + (side[1] * c + up[1] * s) * r, p[2] + (side[2] * c + up[2] * s) * r, side[0] * c + up[0] * q, side[1] * c + up[1] * q, side[2] * c + up[2] * q, j / around, i / (n - 1));
			}
			if (i === 0 || i === n - 1) ends.push([p, i ? ahead : times(ahead, -1), i, r, side, up]);
		}
		const w = around + 1;
		for (let i = 0; i < n - 1; i++) for (let j = 0; j < around; j++) this.quad(first + i * w + j, first + i * w + j + 1, first + (i + 1) * w + j + 1, first + (i + 1) * w + j);
		if (!caps) return this;
		for (const [p, d, , r, s, up] of ends) {
			const middle = this.point(p[0], p[1], p[2], d[0], d[1], d[2]);
			let last = null;
			for (let j = 0; j <= around; j++) {
				const a = (j / around) * Math.PI * 2;
				const [c, q] = [Math.cos(a) * r, Math.sin(a) * flat * r];
				const id = this.point(p[0] + s[0] * c + up[0] * q, p[1] + s[1] * c + up[1] * q, p[2] + s[2] * c + up[2] * q, d[0], d[1], d[2]);
				if (last !== null) this.face(middle, last, id);
				last = id;
			}
		}
		return this;
	}

	// A sheet of points: `f(u, v)` gives [x, y, z] for 0 to 1 each way.
	sheet(nu, nv, f) {
		const first = this.count;
		for (let i = 0; i <= nu; i++) {
			for (let j = 0; j <= nv; j++) {
				const p = f(i / nu, j / nv);
				this.point(p[0], p[1], p[2], 0, 1, 0, i / nu, j / nv);
			}
		}
		const w = nv + 1;
		for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.quad(first + i * w + j, first + i * w + j + 1, first + (i + 1) * w + j + 1, first + (i + 1) * w + j);
		this.smooth(first, nu + 1, w);
		return this;
	}

	// Works the normals of a sheet out of its points. `around` joins its first column and
	// its last; `out` keeps them pointing the way they did.
	smooth(first, rows, cols, around = false, out = false) {
		const d = this.data;
		const p = (i, j) => (first + i * cols + j) * SIZE;
		const all = new Float32Array(rows * cols * 3);
		for (let i = 0; i < rows; i++) {
			for (let j = 0; j < cols; j++) {
				const [a, b] = [p(Math.max(0, i - 1), j), p(Math.min(rows - 1, i + 1), j)];
				const c = p(i, around && j === 0 ? cols - 2 : Math.max(0, j - 1));
				const e = p(i, around && j === cols - 1 ? 1 : Math.min(cols - 1, j + 1));
				const [x1, y1, z1, x2, y2, z2] = [d[e] - d[c], d[e + 1] - d[c + 1], d[e + 2] - d[c + 2], d[b] - d[a], d[b + 1] - d[a + 1], d[b + 2] - d[a + 2]];
				let [x, y, z] = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2];
				const l = Math.hypot(x, y, z);
				const o = p(i, j);
				if (l < 1e-12) [x, y, z] = [d[o + 3], d[o + 4], d[o + 5]];
				else {
					const k = out && x * d[o + 3] + y * d[o + 4] + z * d[o + 5] < 0 ? -1 / l : 1 / l;
					x *= k;
					y *= k;
					z *= k;
				}
				all.set([x, y, z], (i * cols + j) * 3);
			}
		}
		for (let i = 0; i < rows * cols; i++) d.set(all.subarray(i * 3, i * 3 + 3), (first + i) * SIZE + 3);
	}

	// Gives every triangle since `from` (a count of indexes) a normal of its own: facets.
	facet(from = 0) {
		const old = this.index.slice(from, this.length);
		this.length = from;
		for (let t = 0; t < old.length; t += 3) {
			const o = [0, 1, 2].map((k) => old[t + k] * SIZE);
			const p = o.map((q) => [this.data[q], this.data[q + 1], this.data[q + 2]]);
			const n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
			const had = [this.data[o[0] + 3], this.data[o[0] + 4], this.data[o[0] + 5]];
			const s = dot(n, had) < 0 ? -1 : 1;
			const ids = o.map((q) => {
				while ((this.count + 1) * SIZE > this.data.length) this.grow();
				const at = this.count * SIZE;
				this.data.copyWithin(at, q, q + SIZE);
				this.data.set([n[0] * s, n[1] * s, n[2] * s], at + 3);
				return this.count++;
			});
			this.face(...ids);
		}
		return this;
	}

	// A flat outline given a thickness. The outline must not cross itself.
	slab(outline, thick, bevel = 0) {
		const z = thick / 2;
		const area = outline.reduce((s, p, i) => s + p[0] * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * p[1], 0);
		const line = area < 0 ? [...outline].reverse() : outline;
		const tris = earcut(line);
		const n = line.length;
		const inset = bevel
			? line.map((p, i) => {
				const a = line[(i + n - 1) % n];
				const b = line[(i + 1) % n];
				const u = unit([p[1] - a[1], a[0] - p[0], 0]);
				const v = unit([b[1] - p[1], p[0] - b[0], 0]);
				const m = unit([u[0] + v[0], u[1] + v[1], 0]);
				const k = bevel / Math.max(0.35, m[0] * u[0] + m[1] * u[1]);
				return [p[0] - m[0] * k, p[1] - m[1] * k];
			})
			: line;
		for (const s of [1, -1]) {
			const ids = inset.map((p) => this.point(p[0], p[1], s * z, 0, 0, s, p[0], p[1]));
			for (const [a, b, c] of tris) s > 0 ? this.face(ids[a], ids[b], ids[c]) : this.face(ids[c], ids[b], ids[a]);
		}
		for (let i = 0; i < n; i++) {
			const [a, b, e, f] = [line[i], line[(i + 1) % n], inset[i], inset[(i + 1) % n]];
			const o = unit([b[1] - a[1], a[0] - b[0], 0]);
			const y = z - bevel;
			const ids = [[a, -y], [b, -y], [b, y], [a, y]].map(([p, h]) => this.point(p[0], p[1], h, o[0], o[1], 0));
			this.quad(...ids);
			if (!bevel) continue;
			for (const s of [1, -1]) {
				const q = unit([o[0], o[1], s]);
				const edge = [[a, s * y], [b, s * y], [f, s * z], [e, s * z]].map(([p, h]) => this.point(p[0], p[1], h, q[0], q[1], q[2]));
				s > 0 ? this.quad(...edge) : this.quad(edge[3], edge[2], edge[1], edge[0]);
			}
		}
		return this;
	}

	// Moves everything since point `from`.
	shift(from, x, y, z) {
		for (let i = from; i < this.count; i++) {
			this.data[i * SIZE] += x;
			this.data[i * SIZE + 1] += y;
			this.data[i * SIZE + 2] += z;
		}
		return this;
	}

	// The middle and the reach of everything so far, without the ground.
	reach() {
		const lo = [Infinity, Infinity, Infinity];
		const hi = [-Infinity, -Infinity, -Infinity];
		for (let i = 0; i < this.count; i++) {
			const o = i * SIZE;
			if (this.data[o + 6] === GROUND) continue;
			for (let k = 0; k < 3; k++) {
				lo[k] = Math.min(lo[k], this.data[o + k]);
				hi[k] = Math.max(hi[k], this.data[o + k]);
			}
		}
		const center = lo.map((v, i) => (v + hi[i]) / 2);
		return { center, lo, hi, radius: Math.hypot(...hi.map((v, i) => v - lo[i])) / 2 };
	}

	done() {
		return { data: this.data.subarray(0, this.count * SIZE), index: this.index.subarray(0, this.length) };
	}
}

// Cuts a simple outline (counterclockwise) into triangles.
function earcut(line) {
	const left = line.map((_, i) => i);
	const out = [];
	const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
	while (left.length > 3) {
		let cut = false;
		for (let i = 0; i < left.length; i++) {
			const ids = [left[(i + left.length - 1) % left.length], left[i], left[(i + 1) % left.length]];
			const [a, b, c] = ids.map((k) => line[k]);
			if (turn(a, b, c) <= 1e-12) continue;
			if (left.some((k) => !ids.includes(k) && turn(a, b, line[k]) >= 0 && turn(b, c, line[k]) >= 0 && turn(c, a, line[k]) >= 0)) continue;
			out.push(ids);
			left.splice(i, 1);
			cut = true;
			break;
		}
		if (!cut) break;
	}
	if (left.length === 3) out.push([...left]);
	return out;
}

// A smooth way through points, `steps` between each two.
export function curve(points, steps = 10) {
	const out = [];
	const p = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
	for (let i = 0; i < points.length - 1; i++) {
		for (let s = 0; s < steps; s++) {
			const t = s / steps;
			const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
			out.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
		}
	}
	out.push(points.at(-1));
	return out;
}
