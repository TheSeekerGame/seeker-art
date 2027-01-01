// Yes or no: one picture after another, and what came of it.

import { readArt } from './art.js';
import { drawArt } from './studio.js';
import { WHY, nextArt, tally, tasteMark, voteFor, writeVotes } from './votes.js';

const $ = (id) => document.getElementById(id);
const ENOUGH = 100;

// --- What is remembered ------------------------------------------------------------------------

const KEY = 'seeker-art.votes';
const mark = tasteMark();
let votes = [];

function load() {
	try {
		const had = JSON.parse(localStorage.getItem(KEY));
		if (!had) return;
		if (had.mark === mark) votes = had.votes.filter((v) => readArt(v.code));
		// With another taste the same codes are other pictures: those votes are put aside.
		else localStorage.setItem(`${KEY}.${had.mark}`, JSON.stringify(had));
	} catch {}
}

function keep() {
	try {
		localStorage.setItem(KEY, JSON.stringify({ mark, votes }));
	} catch {}
	$('see').textContent = votes.length < ENOUGH ? `${votes.length} / ${ENOUGH}` : `${votes.length}`;
	$('see').setAttribute('aria-label', `results, ${votes.length} so far`);
	$('undo').disabled = !votes.length;
}

// --- The pictures, the next ones drawn ahead ---------------------------------------------------------

const stage = $('stage');
const line = [];

function card(art, why = []) {
	const canvas = document.createElement('canvas');
	canvas.setAttribute('role', 'img');
	canvas.setAttribute('aria-label', 'a cover');
	const size = stage.clientWidth;
	return { art, why, canvas, size, done: drawArt(canvas, art, { width: size, height: size, save: false }) };
}

function fill() {
	while (line.length < 4) {
		const c = card(nextArt([...votes.slice(-150).map((v) => readArt(v.code)), ...line.map((x) => x.art)]));
		line.push(c);
		stage.prepend(c.canvas);
	}
	line.forEach((c, i) => (c.canvas.className = ['now', 'next'][i] || ''));
	chips();
}

const chips = () => [...$('why').children].forEach((b) => {
	const on = line[0].why.includes(b.textContent);
	b.classList.toggle('on', on);
	b.setAttribute('aria-pressed', String(on));
});

function say(yes, from = 0) {
	const c = line.shift();
	votes.push(voteFor(c.art, yes, c.why));
	keep();
	const far = (yes ? 1 : -1) * Math.max(260, stage.clientWidth * 0.7);
	c.canvas.className = 'gone';
	c.canvas.style.transform = `translateX(${from}px)`;
	c.canvas.style.opacity = 1;
	c.canvas.offsetWidth;
	c.canvas.style.transform = `translateX(${far}px) rotate(${yes ? 7 : -7}deg)`;
	c.canvas.style.opacity = '';
	setTimeout(() => c.canvas.remove(), 260);
	fill();
}

function undo() {
	const last = votes.pop();
	if (!last) return;
	keep();
	const c = card(readArt(last.code), [...last.why]);
	line.unshift(c);
	stage.append(c.canvas);
	while (line.length > 4) line.pop().canvas.remove();
	fill();
}

for (const word of WHY) {
	const b = document.createElement('button');
	b.type = 'button';
	b.textContent = word;
	b.onclick = () => {
		const { why } = line[0];
		why.includes(word) ? why.splice(why.indexOf(word), 1) : why.push(word);
		chips();
	};
	$('why').append(b);
}
$('yes').onclick = () => say(true);
$('no').onclick = () => say(false);
$('undo').onclick = undo;

// By hand: pulled to a side.
let held = null;
stage.addEventListener('pointerdown', (e) => {
	if (e.button || held) return;
	held = { id: e.pointerId, x: e.clientX, by: 0, canvas: line[0].canvas };
	stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
	if (held?.id !== e.pointerId) return;
	held.by = e.clientX - held.x;
	held.canvas.style.transform = `translateX(${held.by}px) rotate(${held.by * 0.02}deg)`;
});
const drop = (e) => {
	if (held?.id !== e.pointerId) return;
	const { by, canvas } = held;
	held = null;
	if (e.type === 'pointerup' && Math.abs(by) > Math.min(110, stage.clientWidth * 0.25) && canvas === line[0].canvas) say(by > 0, by);
	else canvas.style.transform = '';
};
stage.addEventListener('pointerup', drop);
stage.addEventListener('pointercancel', drop);

addEventListener('keydown', (e) => {
	if (e.metaKey || e.ctrlKey || e.altKey || $('ask').hidden || held) return;
	const press = (b) => {
		b.classList.add('pressed');
		setTimeout(() => b.classList.remove('pressed'), 120);
	};
	if (e.key === 'ArrowRight' && !e.repeat) say(true), press($('yes'));
	else if (e.key === 'ArrowLeft' && !e.repeat) say(false), press($('no'));
	else if (e.key === 'Backspace' || e.key === 'ArrowUp') undo();
	else if (e.key >= '1' && e.key <= String(WHY.length)) $('why').children[e.key - 1].click();
	else return;
	e.preventDefault();
});

let sizing = 0;
addEventListener('resize', () => {
	clearTimeout(sizing);
	sizing = setTimeout(() => line.forEach((c) => {
		if ($('ask').hidden || c.size === stage.clientWidth) return;
		c.size = stage.clientWidth;
		drawArt(c.canvas, c.art, { width: c.size, height: c.size, save: false });
	}), 200);
});

// --- What came of it ---------------------------------------------------------------------------------------

const sight = new IntersectionObserver((seen) => {
	for (const { target, isIntersecting } of seen) {
		if (!isIntersecting) continue;
		sight.unobserve(target);
		drawArt(target, target.code, { width: target.clientWidth, height: target.clientWidth });
	}
}, { rootMargin: '300px' });

const KINDS = { model: 'subject', style: 'style', palette: 'colors', scheme: 'colors', ground: 'background', layout: 'layout', surface: 'paper', effect: 'effect', size: 'size' };

function walls() {
	sight.disconnect();
	for (const [box, yes] of [[$('liked'), true], [$('not'), false]]) {
		box.replaceChildren(...votes.filter((v) => v.yes === yes).reverse().map((v) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'tile';
			b.setAttribute('aria-label', yes ? 'move to no' : 'move to yes');
			const canvas = document.createElement('canvas');
			canvas.code = v.code;
			b.append(canvas);
			b.onclick = () => {
				v.yes = !v.yes;
				keep();
				walls();
			};
			sight.observe(canvas);
			return b;
		}));
	}
	const n = votes.filter((v) => v.yes).length;
	$('yesses').textContent = `yes ${n}`;
	$('noes').textContent = `no ${votes.length - n}`;
	$('copy').disabled = !votes.length;
	const all = tally(votes).filter((t) => t.all >= 4 && t.kind !== 'signs' && t.name !== 'none' && t.name !== 'other');
	const show = (list) => list.slice(0, 7).map((t) => {
		const li = document.createElement('li');
		const [b, small, i] = ['b', 'small', 'i'].map((x) => document.createElement(x));
		b.textContent = t.name;
		small.textContent = KINDS[t.kind];
		i.textContent = `${t.yes} of ${t.all}`;
		li.append(b, ' ', small, ' ', i);
		return li;
	});
	$('good').replaceChildren(...show(all.filter((t) => t.lift > 0.05)));
	$('bad').replaceChildren(...show(all.filter((t) => t.lift < -0.05).reverse()));
	$('traits').hidden = votes.length < 20;
}

function turn(told) {
	$('told').hidden = !told;
	$('ask').hidden = told;
	$('see').hidden = told;
	$('text').hidden = true;
	scrollTo(0, 0);
	if (told) walls();
	else fill();
}

let gone = 0;
function toast(text) {
	$('toast').textContent = text;
	$('toast').classList.add('on');
	clearTimeout(gone);
	gone = setTimeout(() => $('toast').classList.remove('on'), 1800);
}

$('see').onclick = () => turn(true);
$('more').onclick = () => turn(false);
$('copy').onclick = async () => {
	const text = writeVotes(votes, mark);
	try {
		await navigator.clipboard.writeText(text);
		toast('copied');
	} catch {
		$('text').hidden = false;
		$('text').value = text;
		$('text').select();
	}
};
let sure = 0;
$('over').onclick = () => {
	clearTimeout(sure);
	if ($('over').textContent === 'start over') {
		$('over').textContent = 'really?';
		sure = setTimeout(() => ($('over').textContent = 'start over'), 2500);
		return;
	}
	$('over').textContent = 'start over';
	votes = [];
	keep();
	turn(false);
};

load();
keep();
turn(false);
