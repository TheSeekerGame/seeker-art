// Draws a plan (art.js makes them): the views, what they lie on, the marks over them, and
// then the effects in their order.

import { Glass, Lost } from './gl.js';
import { MODELS } from './models.js';
import { spaceProgram, nookPrograms, lookAt, sunAt, drawSpace } from './space.js';
import { styleProgram, lensProgram } from './styles.js';
import { surfaceProgram, placeProgram, finishProgram, glowProgram, shrinkProgram, measureProgram, developProgram, effectProgram, SURFACES } from './effects.js';
import { drawMarks } from './marks.js';
import { dice, lerp } from './dice.js';
import { toLinear } from './color.js';

const pause = () => new Promise((done) => {
	const { port1, port2 } = new MessageChannel();
	port1.onmessage = () => {
		port1.close();
		done();
	};
	port2.postMessage(0);
});

// --- Models, kept for the next picture -----------------------------------------------------

function modelOf(glass, name, seed, format) {
	const flags = { face: format === 'face', wide: format === 'banner' };
	const key = `${name} ${seed} ${format}`;
	glass.models ||= new Map();
	let m = glass.models.get(key);
	if (m) {
		glass.models.delete(key);
		glass.models.set(key, m);
		return m;
	}
	m = MODELS[name](dice(`${name} ${seed}`), flags);
	if (!m.shader) {
		const frame = m.frame || m.mesh.reach();
		m.center = frame.center;
		m.radius = frame.radius;
		m.on = glass.model(m.mesh.done());
		m.mesh = null;
	}
	m.look = MODELS[name].look(dice(`look ${name} ${seed}`), format);
	glass.models.set(key, m);
	if (glass.models.size > 8) {
		const [old, gone] = glass.models.entries().next().value;
		if (gone.on) glass.forget(gone.on);
		glass.models.delete(old);
	}
	return m;
}

// What its materials look like in these colors.
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const gray = (a) => {
	const l = a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11;
	return [l, l, l];
};
function tints(pal, scheme) {
	const [ground, ink, body, second, accent, light] = pal;
	const lamp = mix(accent, [1, 1, 1], 0.5);
	const metal = mix(gray(light), light, 0.5).map((v) => v * 0.62);
	const glass = mix(ink, second, 0.35);
	const sets = {
		plain: [body, second, accent, mix(ink, second, 0.25), metal, glass, lamp, ground],
		bold: [accent, accent.map((v) => v * 0.45), body, mix(ink, accent, 0.06), metal, glass, lamp, ground],
		quiet: [body, second, mix(body, second, 0.5), mix(ink, second, 0.3), metal, glass, lamp, ground],
		dark: [mix(ink, second, 0.12), mix(ink, second, 0.3), accent, mix(ink, second, 0.05), metal.map((v) => v * 0.5), glass, lamp, ground],
		white: [mix(light, body, 0.12), mix(light, body, 0.4), accent, mix(body, second, 0.6), metal, glass, lamp, ground],
	};
	return sets[scheme] || sets.plain;
}

// --- One view --------------------------------------------------------------------------------

async function view(glass, shot, px, format, before) {
	const model = modelOf(glass, shot.model, shot.seed, format);
	const field = spaceProgram(glass, model);
	const style = styleProgram(glass, shot.style);
	const lens = lensProgram(glass);
	for (const p of [...field, ...nookPrograms(glass), style, lens]) await glass.wait(p);
	const [w, h] = [Math.max(8, Math.round(shot.w * px)), Math.max(8, Math.round(shot.h * px))].map((v) => Math.min(v, glass.most));
	const short = Math.min(w, h);
	const look = { ...model.look };
	const c = shot.camera;
	look.yaw += c.yaw;
	look.pitch = Math.max(-0.24, Math.min(0.249, look.pitch + c.pitch));
	look.roll = (look.roll || 0) + c.roll;
	look.zoom *= c.zoom;
	look.x = (look.x || 0) * (c.center ?? 1) + c.x;
	look.y = (look.y || 0) * (c.center ?? 1) + c.y;
	const seen = lookAt(look, w / h);
	const sun = sunAt(seen, shot.light);
	const pal = shot.palette.map(toLinear);
	let space = before;
	if (!space) space = drawSpace(glass, model, seen, sun, { w, h, soft: shot.light.soft, room: shot.light.room, seed: shot.grain, nook: 0.32 });
	const page = glass.page(w, h);
	const values = {
		...space.read, ...sun, uNook: space.nooks, uMade: model.made.flat(), uPal: pal.flat(), uTint: tints(pal, shot.scheme).flat(),
		uSize: [w, h], uShort: short, uSeed: shot.grain, uFog: shot.fog, uContrast: shot.contrast, uCut: shot.alone ? 1 : 0, uDetail: shot.detail, uWay: shot.way, uStrong: shot.strong,
		uSunAt: [(w / short) * (0.5 + shot.light.side * 0.4), (h / short) * (0.4 + shot.light.high * 0.5)],
	};
	glass.fill(page, style, values);
	if (shot.open <= 0.01) return { page, space };
	const soft = glass.page(w, h);
	glass.fill(soft, lens, { uT: page, uA: space.page.textures[0], uSize: [w, h], uShort: short, uFocus: (seen.far - seen.uRange[0] + (shot.focus - 0.5) * 2) / (seen.uRange[1] - seen.uRange[0]), uOpen: shot.open });
	glass.free(page);
	return { page: soft, space };
}

const BREAKS = new Set(['oil', 'melt', 'mosh', 'sort', 'scan', 'cells', 'negative']);

// --- The whole picture --------------------------------------------------------------------------

// `px` is the shorter side. Leaves the picture on the glass's own canvas.
export async function paint(glass, plan, px) {
	const { gl } = glass;
	const used = [];
	const get = (...a) => {
		const p = glass.page(...a);
		used.push(p);
		return p;
	};
	try {
		const [W, H] = [Math.round(plan.w * px), Math.round(plan.h * px)];
		const surface = surfaceProgram(glass);
		const place = placeProgram(glass);
		const finish = finishProgram(glass);
		const glow = glowProgram(glass);
		const shrink = shrinkProgram(glass);
		const measure = measureProgram(glass);
		const develop = developProgram(glass);
		const effects = plan.fx.map(([name]) => effectProgram(glass, name));
		for (const p of [surface, place, finish, glow, shrink, measure, develop, ...effects]) await glass.wait(p);
		// Views are drawn larger and come out smooth.
		const more = px < 640 ? 2 : px < 1100 ? 1.5 : px < 1700 ? 1.25 : 1;
		const views = [];
		for (const shot of plan.shots) {
			const last = views.at(-1);
			const same = shot.same && last ? last.space : null;
			const v = await view(glass, shot, px * more, plan.format, same);
			used.push(v.page);
			if (!same) used.push(v.space.page, v.space.nooks);
			views.push(v);
			if (!shot.same) await pause();
			if (gl.isContextLost()) throw new Lost('lost');
		}
		const pal = plan.palette.map(toLinear).flat();
		const base = { uSize: [W, H], uShort: Math.min(W, H), uPal: pal };
		let now = get(W, H);
		let next = get(W, H);
		const s = plan.surface;
		glass.fill(now, surface, { ...base, uSeed: s.seed, uKind: SURFACES.indexOf(s.kind), uAmt: s.amount, uArg: s.arg });
		const flats = { ground: plan.palette[0], ink: plan.palette[1], body: plan.palette[2], second: plan.palette[3], accent: plan.palette[4] };
		const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
		gl.enable(gl.BLEND);
		for (const [i, l] of plan.layers.entries()) {
			const turn = l.turn || 0;
			glass.onto(now);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			glass.use(place, {
				...base, uSeed: plan.layerSeed + i * 0.37, uT: l.flat ? views[0].page : views[l.shot].page,
				uBox: l.box, uCrop: l.crop || [0, 0, 1, 1], uInk: l.flat ? [...rgb(flats[l.flat]), 1] : [0, 0, 0, -1],
				uEdge: l.edge ? [...rgb(flats.ink), l.edge] : [0, 0, 0, 0], uUnder: l.under ? [...rgb(l.under), 1] : [0, 0, 0, 0], uTurn: [Math.cos(turn), Math.sin(turn)],
				uShape: [l.shape || 0, l.round || 0, l.torn || 0, l.shadow || 0], uFade: l.fade ?? 1, uMirror: l.mirror || 0,
				uArg: l.line ? [...l.line, 0] : [0, 0, 0, 0],
			});
			gl.bindVertexArray(glass.nothing);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		gl.disable(gl.BLEND);
		// As strong as it has to be to be seen.
		{
			const sizes = [128, 16].map((k) => [Math.round(plan.w * k), Math.round(plan.h * k)]);
			const [a, b] = sizes.map(([w, h]) => glass.page(w, h));
			const one = glass.page(1, 1);
			glass.fill(a, shrink, { uT: now, uSize: sizes[0], uShort: 128 });
			glass.fill(b, shrink, { uT: a, uSize: sizes[1], uShort: 16 });
			glass.fill(one, measure, { uT: b, uSize: [1, 1], uShort: 1 });
			glass.fill(next, develop, { ...base, uT: now, uU: one, uAmt: 0.27 });
			glass.free(a, b, one);
			[now, next] = [next, now];
		}
		const mark = () => {
			if (!plan.marks) return;
			glass.sheet ||= typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(8, 8);
			glass.sheet.width = W;
			glass.sheet.height = H;
			const c = glass.sheet.getContext('2d');
			c.clearRect(0, 0, W, H);
			drawMarks(c, W, H, plan.marks);
			const texture = glass.upload(glass.sheet);
			glass.onto(now);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			glass.use(place, { ...base, uSeed: 0, uT: texture, uBox: [W / px / 2, H / px / 2, W / px / 2, H / px / 2], uCrop: [0, 0, 1, 1], uInk: [0, 0, 0, -1], uEdge: [0, 0, 0, 0], uUnder: [0, 0, 0, 0], uTurn: [1, 0], uShape: [0, 0, 0, 0], uFade: 1, uMirror: 0, uArg: [0, 0, 0, 0] });
			gl.bindVertexArray(glass.nothing);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.deleteTexture(texture);
			gl.disable(gl.BLEND);
		};
		// Signs stay whole: they come after what breaks a picture.
		let marked = false;
		for (const [i, [name, amount, seed, arg]] of plan.fx.entries()) {
			if (!marked && !BREAKS.has(name)) {
				mark();
				marked = true;
			}
			const values = { ...base, uT: now, uAmt: amount, uSeed: seed, uArg: arg };
			if (name === 'bloom') {
				const [w, h] = [Math.max(4, W >> 2), Math.max(4, H >> 2)];
				const a = glass.page(w, h);
				const b = glass.page(w, h);
				const small = { uPal: pal, uSize: [w, h], uShort: Math.min(w, h), uSeed: seed };
				glass.fill(a, glow, { ...small, uT: now, uArg: [0.05 + 0.1 * amount, 1, arg[2], 0] });
				glass.fill(b, glow, { ...small, uT: a, uArg: [0.16 + 0.2 * amount, 0, 0, 0] });
				glass.fill(a, glow, { ...small, uT: b, uArg: [0.05, 0, 0, 0] });
				values.uU = a;
				glass.fill(next, effects[i], values);
				glass.free(a, b);
			} else if (name === 'sort') {
				const k = 256 / Math.min(W, H);
				const [w, h] = [Math.round(W * k), Math.round(H * k)];
				const a = glass.page(w, h);
				glass.fill(a, shrink, { uT: now, uSize: [w, h], uShort: 256 });
				values.uU = a;
				glass.fill(next, effects[i], values);
				glass.free(a);
			} else glass.fill(next, effects[i], values);
			[now, next] = [next, now];
		}
		if (!marked) mark();
		if (glass.canvas.width !== W || glass.canvas.height !== H) {
			glass.canvas.width = W;
			glass.canvas.height = H;
		}
		glass.fill(null, finish, { ...base, uT: now, uSeed: plan.layerSeed, uTone: plan.tone, uLast: plan.last, uAmt: 1, uArg: [0, 0, 0, 0] });
		if (gl.isContextLost()) throw new Lost('lost');
		return glass.canvas;
	} finally {
		if (!gl.isContextLost()) {
			gl.disable(gl.BLEND);
			glass.free(...used);
		}
	}
}

export { Glass, Lost };
