// A picture and everything that can be changed about it, as one element for a page or a
// dialog. It rolls; whoever wants more opens the rest.

import { PARTS, LOCKS, FORMATS, STYLE_NAMES, SCHEMES, readArt, writeArt, randomArt, reroll, rerollPart, reshape } from './art.js';
import { drawArt } from './studio.js';
import { MODEL_NAMES } from './models.js';
import { LAYOUT_NAMES } from './layouts.js';
import { SURFACES, EFFECT_NAMES } from './effects.js';
import { PALETTES, PALETTE_NAMES } from './color.js';
import { MARKS, TRIMS } from './marks.js';
import { newSeed } from './dice.js';
import { EYE } from './eye.js';

const LOCK = '<svg viewBox="0 0 12 14" aria-hidden="true"><path class="bow" d="M3.2 6V4a2.800 2.800 0 0 1 5.600 0v2" fill="none" stroke="currentColor" stroke-width="1.300"/><rect x="1.600" y="6" width="8.800" height="6.600" rx="1.400" fill="currentColor"/></svg>';

const el = (tag, name, text) => {
	const e = document.createElement(tag);
	if (name) e.className = name;
	if (text) e.textContent = text;
	return e;
};
const button = (name, text, press) => {
	const b = el('button', name, text);
	b.type = 'button';
	b.onclick = press;
	return b;
};

// The style sheet comes along, once.
function dress() {
	const href = new URL('../css/maker.css', import.meta.url).href;
	if ([...document.styleSheets].some((s) => s.href === href) || document.querySelector(`link[href="${href}"]`)) return;
	const link = el('link');
	link.rel = 'stylesheet';
	link.href = href;
	document.head.append(link);
}

// What the folded part holds: [what it says, the value it changes].
const SLIDERS = {
	model: [['turn', 'yaw'], ['tilt', 'pitch'], ['lean', 'turn'], ['size', 'zoom'], ['across', 'x'], ['up', 'y']],
	style: [['contrast', 'contrast'], ['lines', 'detail'], ['light across', 'side'], ['light up', 'high'], ['light front', 'front'], ['shadow', 'soft'], ['strength', 'power'], ['fog', 'fog'], ['out of focus', 'open'], ['focus', 'focus']],
	layout: [['relief', 'relief']],
	effects: [['exposure', 'exposure'], ['contrast', 'punch'], ['saturation', 'color'], ['warmth', 'warmth'], ['grain', 'grain'], ['dark edges', 'edges'], ['faded', 'faded']],
};
// Layouts that show more than one thing, and how many.
const VIEWS = { split: 2, collage: 3, sheet: 3, lens: 1.5 };

export class ArtMaker {
	constructor({ art = null, format = null, onchange = null } = {}) {
		dress();
		if (typeof art === 'string') art = readArt(art);
		this.onchange = onchange;
		this.past = [art && (!format || art.format === format) ? { ...art } : art ? reshape(art, format) : randomArt({ format: format || 'cover' })];
		this.at = 0;
		this.locks = new Set();
		this.open = false;
		this.build();
		this.show();
	}

	get art() {
		return { ...this.past[this.at] };
	}

	set art(art) {
		if (typeof art === 'string') art = readArt(art);
		if (art) this.go(art);
	}

	get code() {
		return writeArt(this.past[this.at]);
	}

	// Pictures have no words.
	setWords() {}

	// --- Changes ---------------------------------------------------------------------------

	// A new step: what came after the present one is gone.
	go(art) {
		this.past = [...this.past.slice(Math.max(0, this.at - 60), this.at + 1), { ...art }];
		this.at = this.past.length - 1;
		this.show();
		this.tell();
	}

	step(by) {
		const to = this.at + by;
		if (!this.past[to]) return;
		this.at = to;
		this.show();
		this.tell();
	}

	back() {
		this.step(-1);
	}

	forward() {
		this.past[this.at + 1] ? this.step(1) : this.roll();
	}

	roll() {
		this.go(reroll(this.past[this.at], [...this.locks]));
	}

	rollPart(part) {
		this.go(rerollPart(this.past[this.at], part));
	}

	setFormat(format) {
		if (this.past[this.at].format !== format) this.go(reshape(this.past[this.at], format));
	}

	// One value. While it is being dragged it stays the same step, drawn small.
	set(name, value, live = false) {
		const now = this.past[this.at];
		if (!this.live) {
			this.past = [...this.past.slice(0, this.at + 1), { ...now }];
			this.at = this.past.length - 1;
		}
		this.past[this.at][name] = value;
		this.live = live;
		this.draw(live);
		this.marks();
		if (!live) {
			this.fields();
			this.tell();
		}
	}

	tell() {
		this.onchange?.(this.art, this.code);
	}

	// --- The element ---------------------------------------------------------------------------

	build() {
		this.el = el('div', 'art-maker');
		this.view = el('div', 'art-view');
		this.canvas = el('canvas', 'art-canvas');
		this.canvas.setAttribute('role', 'img');
		this.canvas.setAttribute('aria-label', 'the picture');
		this.small = [44, 32].map((size) => {
			const c = el('canvas', 'art-small');
			c.style.width = c.style.height = `${size}px`;
			c.size = size;
			return c;
		});
		const dots = el('div', 'art-dots');
		dots.append(...this.small);
		this.view.append(this.canvas, dots);
		this.drag();

		const bar = el('div', 'art-bar');
		this.backButton = button('art-step', '‹', () => this.back());
		this.backButton.setAttribute('aria-label', 'back');
		this.rollButton = button('art-roll', '', () => this.roll());
		this.rollButton.innerHTML = `${EYE}<span>surprise</span>`;
		this.nextButton = button('art-step', '›', () => this.step(1));
		this.nextButton.setAttribute('aria-label', 'forward');
		bar.append(this.backButton, this.rollButton, this.nextButton);

		const chips = el('div', 'art-chips');
		this.chips = {};
		for (const part of LOCKS) {
			const chip = el('span', 'art-chip');
			const name = button('art-chip-roll', part, () => this.rollPart(part));
			name.title = `another ${part}`;
			const lock = button('art-chip-lock', '', () => {
				this.locks.has(part) ? this.locks.delete(part) : this.locks.add(part);
				this.marks();
			});
			lock.innerHTML = LOCK;
			lock.setAttribute('aria-label', `keep ${part}`);
			chip.append(name, lock);
			chips.append(chip);
			this.chips[part] = { chip, lock };
		}
		this.moreButton = button('art-more', 'more', () => this.unfold(!this.open));
		this.moreButton.setAttribute('aria-expanded', 'false');
		this.panel = el('div', 'art-panel');
		this.panel.hidden = true;
		const side = el('div', 'art-side');
		side.append(bar, chips, this.moreButton, this.panel);
		this.el.append(this.view, side);
		if (typeof ResizeObserver === 'function') {
			let was = 0;
			new ResizeObserver(() => {
				const w = Math.round(this.canvas.clientWidth);
				if (!w || w === was) return;
				was = w;
				this.draw();
			}).observe(this.view);
		}
	}

	// Dragging the picture turns what is in it.
	drag() {
		const { canvas } = this;
		canvas.onpointerdown = (e) => {
			if (e.button) return;
			const [x, y, yaw, pitch] = [e.clientX, e.clientY, this.past[this.at].yaw, this.past[this.at].pitch];
			let moved = false;
			const [low, high] = [PARTS.pitch[1].min, PARTS.pitch[1].max];
			canvas.onpointermove = (m) => {
				const [dx, dy] = [(m.clientX - x) / canvas.clientWidth, (m.clientY - y) / canvas.clientHeight];
				if (!moved && Math.hypot(m.clientX - x, m.clientY - y) < 5) return;
				if (!moved) canvas.setPointerCapture(e.pointerId);
				moved = true;
				const turned = yaw - dx * 0.4;
				if (!this.live) this.set('yaw', this.past[this.at].yaw, true);
				this.past[this.at].yaw = turned - Math.round(turned);
				if (m.pointerType !== 'touch') this.past[this.at].pitch = Math.max(low, Math.min(high, pitch + dy * 0.25));
				this.draw(true);
			};
			canvas.onpointerup = canvas.onpointercancel = () => {
				canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
				if (!moved) return;
				const now = readArt(writeArt(this.past[this.at]));
				this.past[this.at] = now;
				this.live = false;
				this.show();
				this.tell();
			};
		};
	}

	show() {
		this.live = false;
		const { format } = this.past[this.at];
		this.el.dataset.format = format;
		this.canvas.style.aspectRatio = String(FORMATS[format]);
		this.draw();
		this.marks();
		this.fields();
	}

	// Resolves when the picture is there.
	draw(live = false) {
		const art = this.past[this.at];
		const width = this.canvas.clientWidth;
		if (!width) return Promise.resolve(false);
		const height = width / FORMATS[art.format];
		this.el.classList.add('art-busy');
		const done = drawArt(this.canvas, art, live ? { width, height, dpr: Math.min(1, 448 / height), save: false } : { width, height }).then((mine) => {
			if (mine) this.el.classList.remove('art-busy');
			return mine;
		});
		if (art.format === 'face' && !live) for (const c of this.small) drawArt(c, art, { width: c.size, height: c.size });
		return done;
	}

	marks() {
		this.backButton.disabled = this.at === 0;
		this.nextButton.disabled = this.at === this.past.length - 1;
		for (const part of LOCKS) {
			const on = this.locks.has(part);
			this.chips[part].chip.classList.toggle('art-kept', on);
			this.chips[part].lock.setAttribute('aria-pressed', String(on));
		}
	}

	// --- Everything else ------------------------------------------------------------------------------

	unfold(open) {
		this.open = open;
		this.panel.hidden = !open;
		this.moreButton.textContent = open ? 'less' : 'more';
		this.moreButton.setAttribute('aria-expanded', String(open));
		this.el.classList.toggle('art-open', open);
		this.fields();
		this.draw();
	}

	fields() {
		if (!this.open) return;
		const art = this.past[this.at];
		const at = this.panel.scrollTop;
		const held = document.activeElement?.dataset?.art;
		const groups = [
			['model', [this.choice('model', 'model', MODEL_NAMES), this.again('modelSeed', 'another one'), ...this.sliders('model')]],
			['style', [this.choice('style', 'style', STYLE_NAMES), ...this.sliders('style')]],
			['layout', [this.choice('layout', 'layout', LAYOUT_NAMES), this.again('layoutSeed', 'another cut'), this.choice('paper', 'surface', SURFACES), ...this.sliders('layout'), ...this.views()]],
			['colors', [this.swatches(), this.accent(), this.choice('used as', 'scheme', SCHEMES), this.choice('inside', 'inner', ['', ...PALETTE_NAMES], { '': 'the same' })]],
			['marks', [this.choice('signs', 'mark', MARKS), this.choice('trim', 'trim', TRIMS), art.mark !== 'none' || art.trim !== 'none' ? this.again('markSeed', 'other signs') : null]],
			['effects', [...this.effects(), ...this.sliders('effects'), this.again('chance', 'another chance')]],
		];
		this.panel.replaceChildren(...groups.map(([name, rows]) => {
			const group = el('details', 'art-group');
			group.open = this.unfolded?.has(name) ?? name === 'model';
			group.ontoggle = () => {
				this.unfolded ||= new Set(['model']);
				group.open ? this.unfolded.add(name) : this.unfolded.delete(name);
			};
			const head = el('summary', 'art-group-name', name);
			const body = el('div', 'art-rows');
			body.append(...rows.filter(Boolean));
			group.append(head, body);
			return group;
		}));
		this.panel.scrollTop = at;
		if (held) this.panel.querySelector(`[data-art="${held}"]`)?.focus({ preventScroll: true });
	}

	row(name, ...what) {
		const row = el('label', 'art-row');
		row.append(el('span', 'art-name', name), ...what);
		return row;
	}

	choice(says, name, list, names = {}) {
		const select = el('select', 'art-select');
		select.dataset.art = name;
		for (const v of list) select.append(new Option(names[v] || v, v));
		select.value = this.past[this.at][name];
		select.onchange = () => this.set(name, select.value);
		return this.row(says, select);
	}

	again(name, says) {
		const b = button('art-roll art-again', '', () => this.set(name, newSeed(4)));
		b.dataset.art = name;
		b.innerHTML = `${EYE}<span>${says}</span>`;
		return b;
	}

	sliders(group) {
		return SLIDERS[group].map(([says, name]) => this.slider(says, name));
	}

	slider(says, name) {
		const { min, max, steps } = PARTS[name][1];
		const input = el('input', 'art-range');
		input.type = 'range';
		input.dataset.art = name;
		Object.assign(input, { min, max, step: (max - min) / steps });
		input.value = this.past[this.at][name];
		input.oninput = () => this.set(name, Number(input.value), true);
		input.onchange = () => this.set(name, Number(input.value));
		return this.row(says, input);
	}

	views() {
		const n = VIEWS[this.past[this.at].layout] || 1;
		const out = [];
		for (let i = 2; i <= Math.ceil(n); i++) {
			if (n >= 2) out.push(this.choice(`model ${i}`, `model${i}`, MODEL_NAMES));
			out.push(this.choice(`style ${i}`, `style${i}`, STYLE_NAMES));
		}
		return out;
	}

	swatches() {
		const box = el('div', 'art-swatches');
		for (const name of PALETTE_NAMES) {
			const p = PALETTES[name];
			const b = button('art-swatch', '', () => this.set('palette', name));
			b.title = name;
			b.setAttribute('aria-label', name);
			b.setAttribute('aria-pressed', String(this.past[this.at].palette === name));
			b.style.background = `linear-gradient(90deg, ${p[0]} 0 46%, ${p[2]} 46% 64%, ${p[3]} 64% 80%, ${p[4]} 80%)`;
			box.append(b);
		}
		return box;
	}

	accent() {
		const art = this.past[this.at];
		const input = el('input', 'art-color');
		input.type = 'color';
		input.dataset.art = 'accent';
		input.value = art.accent || PALETTES[art.palette][4];
		input.oninput = () => this.set('accent', input.value.toLowerCase(), true);
		input.onchange = () => this.set('accent', input.value.toLowerCase());
		const row = this.row('accent', input);
		if (art.accent) row.append(button('art-clear', 'undo', () => this.set('accent', '')));
		return row;
	}

	effects() {
		const { effects } = this.past[this.at];
		const put = (list, live) => this.set('effects', list, live);
		const rows = effects.map(([name, amount], i) => {
			const range = el('input', 'art-range');
			Object.assign(range, { type: 'range', min: 1, max: 9, step: 1 });
			range.value = Math.round(amount * 9);
			range.dataset.art = `fx ${name}`;
			const change = (live) => put(effects.map((e, k) => (k === i ? [name, Number(range.value) / 9] : e)), live);
			range.oninput = () => change(true);
			range.onchange = () => change(false);
			const up = button('art-clear', '↑', () => put(effects.map((e, k) => (k === i - 1 ? effects[i] : k === i ? effects[i - 1] : e))));
			up.disabled = i === 0;
			up.setAttribute('aria-label', `${name} earlier`);
			const off = button('art-clear', '×', () => put(effects.filter((_, k) => k !== i)));
			off.setAttribute('aria-label', `without ${name}`);
			const row = this.row(name, range);
			row.append(up, off);
			return row;
		});
		const left = EFFECT_NAMES.filter((n) => !effects.some(([e]) => e === n));
		if (effects.length < 8 && left.length) {
			const add = el('select', 'art-select');
			add.dataset.art = 'fx add';
			add.append(new Option('add…', ''), ...left.map((n) => new Option(n, n)));
			add.onchange = () => add.value && put([...effects, [add.value, 5 / 9]]);
			rows.push(this.row('effect', add));
		}
		return rows;
	}
}
