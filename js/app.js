// The page: the maker, a link to what it shows, and a way to take it along.

import { ArtMaker, FORMATS, drawArt, randomArt, readArt } from './embed.js';
import { pngOf } from './studio.js';
import { EYE } from './eye.js';

const $ = (id) => document.getElementById(id);
const given = readArt(new URLSearchParams(location.search).get('a') || '');

const maker = new ArtMaker({ art: given, format: given?.format || 'cover', onchange: shown });
$('maker').replaceChildren(maker.el);
window.seekerArt = maker;

const linkOf = () => `${location.origin}${location.pathname}?a=${maker.code}`;

function shown() {
	history.replaceState(null, '', `?a=${maker.code}`);
	for (const b of document.querySelectorAll('[data-format]')) if (b.parentElement.className === 'seg') {
		const on = b.dataset.format === maker.art.format;
		b.classList.toggle('on', on);
		b.setAttribute('aria-pressed', String(on));
	}
	if ($('tiles').childElementCount && $('tiles').dataset.format !== maker.art.format) many();
}

for (const b of document.querySelectorAll('.seg button')) b.onclick = () => maker.setFormat(b.dataset.format);

for (const a of document.querySelectorAll('.follow')) a.insertAdjacentHTML('afterbegin', EYE);

// --- Taking it along --------------------------------------------------------------------------

let gone = 0;
function say(text) {
	$('toast').textContent = text;
	$('toast').classList.add('on');
	clearTimeout(gone);
	gone = setTimeout(() => $('toast').classList.remove('on'), 1800);
}

$('link').onclick = async () => {
	try {
		await navigator.clipboard.writeText(linkOf());
		say('link copied');
	} catch {
		prompt('the link', linkOf());
	}
};

$('share').hidden = !navigator.share;
document.body.classList.toggle('can-share', !!navigator.share);
$('share').onclick = () => navigator.share({ title: 'SEEKER ART', text: 'made with @TheSeekerGame', url: linkOf() }).catch(() => {});

$('save').onclick = async () => {
	$('save').disabled = true;
	try {
		const { art, code } = maker;
		const blob = await pngOf(art, 3000);
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `seeker-art-${code.slice(3, 20).replaceAll('.', '-')}.png`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 20000);
	} finally {
		$('save').disabled = false;
	}
};

// --- Many at once ---------------------------------------------------------------------------------

$('many').innerHTML = `${EYE}<span>twelve more</span>`;
$('many').onclick = many;

function many() {
	const { format } = maker.art;
	const box = $('tiles');
	box.dataset.format = format;
	box.replaceChildren();
	for (let i = 0; i < 12; i++) {
		const art = randomArt({ format });
		const tile = document.createElement('button');
		tile.type = 'button';
		tile.className = 'tile';
		tile.style.aspectRatio = String(FORMATS[format]);
		tile.setAttribute('aria-label', 'use this one');
		const canvas = document.createElement('canvas');
		tile.append(canvas);
		tile.onclick = () => {
			maker.art = art;
			scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
		};
		box.append(tile);
		drawArt(canvas, art, { width: tile.clientWidth, height: tile.clientWidth / FORMATS[format] });
	}
}

// --- Keys --------------------------------------------------------------------------------------------

addEventListener('keydown', (e) => {
	if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, select, textarea, button, summary, a')) return;
	if (e.key === ' ') maker.roll();
	else if (e.key === 'ArrowLeft') maker.back();
	else if (e.key === 'ArrowRight') maker.forward();
	else return;
	e.preventDefault();
});

shown();
