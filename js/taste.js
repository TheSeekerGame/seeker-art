// What goes with what. A roll picks a manner first, and the manner picks the rest from what
// is known to look well in it. Nothing here draws; it only settles the values of PARTS.

import { PALETTES, isDark, lightness } from './color.js';
import { seedFrom } from './dice.js';

// Lists with weights: 'name name*3 name*0.5'.
const pool = (text) => Object.fromEntries(text.trim().split(/\s+/).map((w) => {
	const [name, k = 1] = w.split('*');
	return [name, Number(k)];
}));

const BUILT = 'tower*3 facade*1.5 town*2 stairs*2 mast*1.4 gates*2';
const MACHINES = 'stack*2 hoses*1.6 craft*1.3 blades*1.6 speakers*1.3 cables*1.5 totem';
const GROWN = 'rocks*1.6 peaks*2 trees*2 plants*1.5 spine*1.5 shell web';
const FORMS = 'liquid*1.6 rings*1.4 head*2 foil*1.3 marble*1.3';

// A manner: how often, what it shows, how it is drawn, in which colors, laid out how, and
// what may happen to it after. [low, high] are rolled evenly.
const MANNERS = {
	// Things standing in fog.
	mist: {
		often: 15, space: 0.14,
		models: `${BUILT} blades head*0.8 peaks*2.5 trees*2.6 rocks*1.2 cables*0.5 craft*1.4 shards*0.5 stack*0.5`,
		styles: 'fog',
		palettes: 'fog reed ash*1.4 steel slate*1.1 frost petrol*1.3 heather*1.1 sand navy rust lichen wine*0.8 tarn plum oxide*0.7 blush*0.6 marsh clay*0.6',
		schemes: 'quiet*2 plain*2 dark*1.4 white*0.5',
		layouts: 'full*8 window*1.6 band*0.8 slices*0.8 lens*0.5 twin*0.4 disc*0.3',
		fog: [0.4, 1.1], power: [0.8, 1.15], open: [0, 0.05],
		surface: 'plain',
		effects: 'sort*1.2 scan*0.8 tilt*1.2 dust scratch*0.35 leak*0.5 wrap*0.9 melt*0.3 oil*0.7 dew*0.9 mosh*0.5 folds*0.5 bloom*0.3', most: 2,
		grain: [0.35, 0.8], color: [0.6, 1], punch: [-0.2, 0.3], faded: [0, 0.4], edges: [0.1, 0.5],
	},
	// Before a flat ground, with a good lamp.
	studio: {
		often: 13,
		models: `${MACHINES} ${FORMS} ${GROWN} stairs town*0.8 cage*0.4`,
		styles: 'studio',
		palettes: 'reed fog clay slate*1.2 mustard oxide*1.2 heather lichen*0.8 blush*0.8 sand petrol*1.3 wine*1.1 ash*1.2 press*0.7 ice*0.8 navy*0.8 steel*0.7 rust*0.6 paper*0.5',
		schemes: 'bold*2.4 dark*2.4 white*1.6 plain*1.6 quiet',
		layouts: 'full*7 figure*1.3 band*1.2 disc*0.6 lens*0.9 slices*0.8 split*0.5 window*0.6 twin*0.4',
		fog: [0, 0.3], power: [0.8, 1.15], open: [0, 0.06],
		surface: 'plain*3 paper plaster',
		effects: 'split*0.8 wrap*1.5 dew*1.3 misprint*0.7 oil*0.8 cells*0.15 dither*0.7 sort*0.9 folds*0.6 dust*0.9 scan*0.6 mosh*0.6 tilt*0.7 scratch*0.5', most: 2,
		grain: [0.2, 0.6], color: [0.7, 1.05], punch: [0, 0.35], faded: [0, 0.35], edges: [0.05, 0.4],
	},
	// Hardly any light at all.
	night: {
		often: 12, space: 0.04,
		models: 'blades*2 rings*1.8 liquid*1.5 hoses*1.5 foil*1.4 cables*1.3 gates*1.6 speakers*1.2 head*2 veils*1.6 stack*1.3 craft*1.4 spine*1.2 web*0.8 shell*0.7 tower town facade*0.8 marble*0.8',
		styles: 'night',
		palettes: 'coal ember*1.2 moss tarn*1.2 navy*1.1 plum*1.2 rust*1.2 steel*1.1 bone marsh petrol*0.8 wine',
		schemes: 'plain*2 dark*2 bold*1.2 quiet',
		layouts: 'full*9 window twin*0.7 slices*0.6 disc*0.4 split*0.3',
		fog: [0.05, 0.5], power: [1.3, 2], open: [0.02, 0.14],
		surface: 'plain smoke',
		always: 'bloom', effects: 'split*1.2 tilt*0.8 leak*0.7 scratch*0.5 dust*0.8 wrap*0.8 sort*0.8 scan*0.7 dew*0.8 mosh*0.4', most: 2,
		grain: [0.35, 0.85], color: [0.7, 1.1], punch: [0, 0.3], faded: [0, 0.3], edges: [0.2, 0.7],
	},
	// By hand, on paper.
	ink: {
		often: 17,
		models: `${BUILT} ${MACHINES} ${GROWN} ${FORMS} shards cage*0.7`,
		styles: 'pen*2 dots*1.7 engrave*2 graphite*1.6 levels',
		palettes: 'paper*1.3 frost*1.2 cream*1.2 biro*1.6 blush lichen press*1.3 ice chalk sand reed*0.6 fog*0.4 mustard*0.5 heather*0.6 clay*0.4',
		schemes: 'plain*3 quiet*1.5 white*1.5',
		layouts: 'full*6 figure*1.2 window*1.3 disc*0.6 sheet*1.1 twin*0.8 lens*1.1 echo*0.5 split*0.5 slices*0.5',
		fog: [0, 0.5], power: [1, 1], open: [0, 0], detail: [0.75, 1.2], contrast: [1, 1.5],
		surface: 'paper*3 squared*1.6 graph*1.2 lined*0.7 marks card cloth*0.4 newsprint*0.6 copied*0.6 plaster*0.3',
		effects: 'folds*1.5 misprint*0.8 dust*0.8 scratch*0.5 tape*0.9 sort*0.5 scan*0.5 wrap*0.5 melt*0.4 negative*0.4', most: 2,
		grain: [0.1, 0.4], color: [0.8, 1], punch: [0, 0.2], faded: [0, 0.3], edges: [0, 0.25], space: 0.5,
	},
	// Flat inks from a small press.
	press: {
		often: 11,
		models: `${BUILT} ${MACHINES} ${GROWN} head*2 liquid rings shards shell*1.2`,
		styles: 'riso*2 cut*2 plan*2',
		palettes: 'paper cream*0.8 press*1.3 lichen blush ice sand mustard*1.2 clay*1.3 slate*1.2 oxide*1.2 reed heather petrol*1.3 wine fog*0.7 navy*0.7 ash*0.8',
		schemes: 'plain*3 bold quiet',
		layouts: 'full*5 band*1.3 figure*1.8 split*0.6 sheet*0.7 slices*0.8 echo*0.8 disc*0.7 window*0.8 lens*0.6',
		fog: [0, 0.35], power: [1, 1], open: [0, 0], detail: [0.6, 1.1], contrast: [1.1, 1.6],
		surface: 'paper*3 card*1.2 newsprint cloth*0.7 plaster*0.5',
		effects: 'misprint*2 folds*1.4 dust*0.8 sort*0.5 cells*0.5 scratch*0.6 tape*0.4 scan*0.5 mosh*0.4', most: 2,
		grain: [0.15, 0.45], color: [0.8, 1.05], punch: [0, 0.2], faded: [0, 0.35], edges: [0, 0.25],
	},
	// A copy of a copy.
	copy: {
		often: 7,
		models: `${BUILT} ${MACHINES} head*3.5 rocks peaks trees*1.3 plants foil*1.5 marble spine*1.4 liquid*0.8`,
		styles: 'copy',
		palettes: 'paper*1.4 chalk*1.4 press frost blush sand*0.7 mustard*0.9 clay*0.6 reed*0.7 cream ice*0.7 heather*0.8',
		schemes: 'plain*2 white',
		layouts: 'full*4 split slices*1.5 twin*1.2 sheet*0.9 window*0.9 lens*0.7 figure*0.6 band*0.8 echo*0.5',
		fog: [0, 0.4], power: [1, 1], open: [0, 0], contrast: [1.1, 1.7],
		surface: 'copied*2 paper newsprint card*0.6',
		effects: 'sort*2 scan*1.8 mosh*1.1 negative scratch*0.5 folds*0.9 dust*0.7 misprint*0.6 cells*0.4 tape*0.4', most: 3,
		grain: [0.2, 0.5], color: [0.9, 1], punch: [0.1, 0.4], faded: [0, 0.3], edges: [0, 0.3],
	},
	// Lines and dots of light on a dark ground.
	trace: {
		often: 9, space: 0.06,
		models: 'totem*1.6 stack*1.3 craft*1.2 spine*1.6 plants*1.3 cage*1.4 mast*1.2 head*2.4 rings shell*1.3 town*1.1 tower peaks*1.5 trees liquid*0.8 speakers*0.7 cables*0.7 gates web*0.6',
		styles: 'chalk*2 points*1.8 xray*1.8',
		palettes: 'coal ember moss*0.8 tarn navy*1.2 plum*1.1 rust steel*1.2 bone*1.2 marsh petrol*1.3 wine*1.2 ash*0.5',
		schemes: 'plain',
		layouts: 'full*6 twin*1.3 lens*0.7 window slices*0.6 disc*0.6 sheet*0.6',
		fog: [0, 0.5], power: [1, 1], open: [0, 0.03], detail: [0.8, 1.3], contrast: [1.1, 1.6],
		surface: 'plain*2 smoke plaster*0.6 graph*0.35 marks*0.5 card*0.3',
		effects: 'bloom*1.5 split*0.7 dust scratch*0.4 sort*0.8 scan*0.8 tilt*0.5 folds*0.6 mosh*0.4 wrap*0.5', most: 2,
		grain: [0.25, 0.65], color: [0.8, 1.1], punch: [0, 0.3], faded: [0, 0.35], edges: [0.1, 0.5],
	},
	// Different pictures in one.
	collage: {
		often: 10,
		models: `${BUILT} ${MACHINES} ${GROWN} ${FORMS}`,
		styles: 'studio*2 fog*1.5 copy*1.3 engrave pen*0.7 dots*0.7 riso*0.7 cut*0.7',
		second: 'studio copy*1.5 engrave*1.4 dots pen*0.8 riso*0.8 cut*0.8 fog graphite*0.7 plan*0.5',
		palettes: 'paper press*1.2 cream*0.8 chalk lichen*0.8 blush*0.8 sand frost*0.8 ice reed fog slate clay*0.8 mustard*0.7 heather*0.7',
		schemes: 'plain*2 dark bold white',
		layouts: 'collage*2.4 split*1.4 sheet*1.6 lens*0.8',
		fog: [0.1, 0.6], power: [0.85, 1.1], open: [0, 0.03], contrast: [1.1, 1.5],
		surface: 'paper*2 squared card*1.3 newsprint graph*0.6 copied plaster*0.7',
		effects: 'misprint sort*1.3 mosh*0.9 folds*1.2 wrap tape dust*0.8 scan*0.8 scratch*0.7 cells*0.5', most: 2,
		grain: [0.25, 0.6], color: [0.65, 1], punch: [0, 0.3], faded: [0, 0.4], edges: [0, 0.3],
	},
	// Something broke on the way.
	wreck: {
		often: 7,
		models: `${BUILT} blades*1.5 cables hoses head*3 peaks*1.5 foil*1.5 marble shards liquid speakers rocks trees`,
		styles: 'fog*2 studio*1.6 night*0.7 copy*0.8',
		palettes: 'ice ash steel*1.2 slate fog*0.7 petrol wine rust*0.8 heather paper*0.6 clay*0.7 navy plum*0.8 tarn reed*0.7 oxide*0.7',
		schemes: 'plain*2 quiet white dark',
		layouts: 'full*5 slices split*0.5 window*0.6 band*0.5',
		fog: [0.1, 0.6], power: [0.9, 1.2], open: [0, 0.04],
		surface: 'plain',
		always: 'sort*1.5 mosh*1.4 scan melt*0.7 cells*0.25', effects: 'sort mosh*0.8 split*0.8 scratch*0.4 scan*0.7 dust*0.5 wrap*0.6 cells*0.2 negative*0.3', most: 2, hard: true,
		grain: [0.3, 0.7], color: [0.6, 1], punch: [0, 0.35], faded: [0, 0.35], edges: [0.05, 0.4],
	},
	// Nearly nothing.
	sparse: {
		often: 5,
		models: 'swarm*2 veils*1.6 cage*0.5 peaks*0.7 rings*0.7 gates*0.5',
		styles: 'night*2.5 points',
		palettes: 'ember tarn*1.2 navy rust*1.2 steel*1.2 bone marsh petrol*1.2 wine moss*0.7',
		schemes: 'plain',
		layouts: 'full',
		fog: [0, 0.4], power: [1, 1.5], open: [0.02, 0.12],
		surface: 'plain smoke',
		always: 'bloom', effects: 'split dust*0.8 scratch*0.6 tilt*0.6 leak*0.6', most: 1,
		grain: [0.4, 0.9], color: [0.8, 1.2], punch: [0, 0.2], faded: [0, 0.4], edges: [0.2, 0.6],
	},
	// Photographs made of three inks.
	raster: {
		often: 4,
		models: `${BUILT} blades hoses head*3 peaks*1.6 trees liquid*1.3 rocks speakers foil shell spine`,
		styles: 'studio*2 fog',
		palettes: 'paper press cream slate*1.2 clay*1.2 petrol*1.2 mustard oxide wine navy lichen heather ice steel',
		schemes: 'plain*2 white dark*0.6',
		layouts: 'full*5 window band figure*0.6 disc*0.5',
		fog: [0.1, 0.5], power: [0.9, 1.1], open: [0, 0.02],
		surface: 'plain',
		always: 'dither', effects: 'misprint*0.6 folds dust*0.7 sort*0.6 scratch*0.4', most: 1,
		grain: [0.05, 0.25], color: [1, 1], punch: [0, 0.2], faded: [0, 0.3], edges: [0, 0.2],
	},
};
for (const m of Object.values(MANNERS)) for (const k of ['models', 'styles', 'second', 'palettes', 'schemes', 'layouts', 'surface', 'effects', 'always']) if (m[k]) m[k] = pool(m[k]);

// Faces have to be one clear thing, also when they are as small as a letter.
const FACE = {
	models: pool('head*5 liquid*1.6 rings*1.6 stack*1.5 speakers*1.3 totem*1.5 blades*1.4 spine*0.7 shell*1.4 plants*1.1 rocks*1.2 cage*0.6 marble*0.8 foil*0.3 gates*0.6 peaks*0.25 tower*0.3'),
	layouts: pool('full*8 disc*0.9 figure*1.4 twin*0.9 split*0.6 slices*0.9 lens*0.9 band*0.3'),
	manners: pool('mist*0.6 studio*2.2 night*1.1 ink*1.5 press*1.7 copy*1.2 trace*1.1 wreck*0.5 raster*0.8'),
};
const BANNER = {
	models: pool('tower*1.6 town*1.5 mast*1.3 gates*0.5 peaks*3 trees*2.6 rocks*1.3 hoses*0.8 cables blades craft stack*1.4 speakers*0.6 head*1.6 liquid*1.2 rings*1.1 marble*0.8 foil*0.6 spine*0.8 swarm*0.8 veils*0.4 shards*0.7 plants*0.8 stairs web*0.5 cage*0.4 shell*0.5'),
	layouts: pool('full*9 slices*0.8 figure*1.1 window*1.1 sheet*0.8 band*0.6 lens*0.7 disc*0.7'),
};

// Both pools at once.
const meet = (a, b, much = 1) => {
	const out = {};
	for (const k in a) if (b[k]) out[k] = a[k] * b[k] ** much;
	return Object.keys(out).length ? out : a;
};

const is = (v, text) => text.split(' ').includes(v);

// Pairs that are too close to something that exists, or that do not work.
function refuses(a) {
	const [model, style, palette, layout] = [a.model, a.style, a.palette, a.layout];
	if (model === 'tower' && style === 'fog' && is(palette, 'fog frost ash paper') && a.scheme !== 'dark') return true;
	if (model === 'hoses' && is(palette, 'reed lichen fog marsh')) return true;
	if (is(model, 'marble foil') && is(style, 'pen dots engrave graphite') && is(palette, 'biro cream paper')) return true;
	if (palette === 'biro' && is(style, 'pen dots engrave graphite plan') && is(layout, 'sheet collage')) return true;
	if (model === 'trees' && is(style, 'dots graphite pen engrave plan') && is(palette, 'frost ice biro')) return true;
	if (model === 'craft' && is(style, 'engrave riso copy dots cut plan') && is(palette, 'paper blush cream')) return true;
	if (model === 'rings' && is(palette, 'moss marsh reed')) return true;
	if (model === 'veils' && is(palette, 'ember rust coal')) return true;
	if (model === 'stack' && is(palette, 'navy')) return true;
	if (model === 'web' && is(palette, 'slate')) return true;
	if (model === 'shards' && style === 'studio' && lightness(PALETTES[palette][0]) > 0.7) return true;
	if (model === 'gates' && style === 'night' && palette === 'tarn') return true;
	if (model === 'totem' && style === 'chalk' && is(palette, 'moss tarn marsh petrol')) return true;
	if (model === 'peaks' && layout === 'window' && is(palette, 'lichen reed')) return true;
	if (model === 'swarm' && is(palette, 'coal plum bone')) return true;
	if (is(model, 'mast blades') && is(palette, 'oxide') && a.scheme === 'bold') return true;
	// Dark things on a dark ground, in fog or in flat light, are mud.
	if (a.scheme === 'dark' && is(style, 'fog studio copy') && isDark(PALETTES[palette])) return true;
	if (model === 'craft' && style === 'night' && a.scheme === 'dark') return true;
	if (is(style, 'studio') && is(model, 'trees mast cage plants') && a.scheme === 'quiet') return true;
	if (is(style, 'night chalk points xray') && !isDark(PALETTES[palette])) return true;
	if (a.face && style === 'night' && a.scheme === 'dark') return true;
	// White things in pale fog are not there; white ones lose their form in three inks.
	if (a.scheme === 'white' && style === 'fog' && lightness(PALETTES[palette][0]) > 0.5) return true;
	if (a.manner === 'raster' && (a.scheme === 'white' || is(model, 'trees mast cage cables spine web stairs'))) return true;
	// Thin things drown in a screen of dots or in flat shapes.
	if (is(model, 'mast cage trees swarm') && is(style, 'riso cut copy dots graphite') && model !== 'trees') return true;
	if (is(model, 'swarm veils') && !is(style, 'night points fog studio')) return true;
	if (is(model, 'foil marble facade veils') && is(style, 'levels plan xray cut points chalk')) return true;
	if (is(model, 'foil marble facade veils shards') && is(layout, 'figure echo')) return true;
	if (is(model, 'town peaks gates') && is(layout, 'figure echo')) return true;
	if (is(model, 'foil marble') && style === 'fog') return true;
	if (model === 'marble' && style === 'riso') return true;
	if (is(model, 'cables web') && is(style, 'levels')) return true;
	return false;
}

export function taste(roll, format) {
	const wide = format === 'banner';
	const face = format === 'face';
	const often = Object.fromEntries(Object.entries(MANNERS).map(([k, m]) => [k, m.often]));
	const manner = roll.weigh(face ? meet(often, FACE.manners) : often);
	const m = MANNERS[manner];
	const some = ([a, b]) => roll.between(a, b);
	const a = { manner, face };
	const models = face ? meet(m.models, FACE.models) : wide ? meet(m.models, BANNER.models) : m.models;
	const layouts = face ? meet(m.layouts, FACE.layouts, 0.6) : wide ? meet(m.layouts, BANNER.layouts, 0.6) : m.layouts;
	for (let i = 0; i < 24; i++) {
		a.model = roll.weigh(models);
		a.style = roll.weigh(m.styles);
		a.palette = roll.weigh(m.palettes);
		a.layout = roll.weigh(layouts);
		a.scheme = roll.weigh(m.schemes);
		if (!refuses(a)) break;
	}
	a.modelSeed = seedFrom(roll, 4);
	a.accent = '';
	const ground = PALETTES[a.palette];
	const dark = isDark(ground);

	// A dark view in a pale sheet, now and then.
	a.inner = '';
	if (!dark && ['window', 'disc', 'sheet'].includes(a.layout) && ['fog', 'studio'].includes(a.style) && roll.chance(0.5)) a.inner = roll.pick(['coal', 'steel', 'rust', 'petrol', 'wine', 'ash', 'navy', 'tarn', 'slate', 'clay']);

	// The camera. Each model has a view of its own; this only leans it.
	a.yaw = roll.between(-0.03, 0.03);
	a.pitch = roll.between(-0.01, 0.01);
	a.turn = 0;
	a.zoom = face ? roll.between(0.95, 1.12) : roll.between(0.9, 1.15);
	a.x = a.y = 0;
	if (wide) {
		// The left is for a name.
		const all = ['peaks', 'town', 'trees', 'marble', 'foil', 'swarm', 'facade'].includes(a.model);
		a.x = all ? roll.between(0.1, 0.9) : roll.between(0.75, 2);
		a.zoom = all ? roll.between(1, 1.6) : roll.between(1, 2);
		if (['figure', 'window', 'disc'].includes(a.layout)) {
			a.x = a.layout === 'figure' ? 0.95 : 0;
			a.zoom = roll.between(0.95, 1.2);
		}
	} else if (!face && a.layout === 'full' && roll.chance(m.space ?? 0.2) && !['facade', 'foil', 'marble', 'gates', 'veils', 'swarm'].includes(a.model)) {
		// Small, with much room around it.
		a.zoom = roll.between(0.5, 0.78);
		a.x = roll.pick([0, 0.3, -0.3, 0.42, -0.42]);
		a.y = roll.pick([0, 0, -0.3, 0.24]);
	} else if (!face && roll.chance(0.16)) a.zoom = roll.between(1.3, 1.9);
	if (a.layout === 'figure' && !wide) a.zoom = roll.between(0.95, 1.2);
	if (a.layout === 'twin') a.zoom = roll.between(1.05, 1.6);

	// Light: from the side, from behind, from above, or flat from the front.
	const light = roll.weigh(m.styles.night ? { side: 2, behind: 3, above: 1 } : { side: 4, behind: 1.1, above: 1.4, front: 0.9 });
	const s = roll.sign();
	[a.side, a.high, a.front] = { side: [s * roll.between(0.6, 1), roll.between(0.1, 0.6), roll.between(0.15, 0.5)], behind: [s * roll.between(0.4, 1), roll.between(0.2, 0.7), -roll.between(0.1, 0.5)], above: [s * roll.between(0, 0.35), roll.between(0.75, 1), roll.between(0.1, 0.45)], front: [s * roll.between(0.1, 0.5), roll.between(0.3, 0.6), roll.between(0.7, 1)] }[light];
	a.soft = roll.pick([0.002, 0.004, 0.008, 0.018]);
	a.power = some(m.power) * (face && m.styles.night ? 1.2 : 1) * (light === 'behind' && !m.styles.night ? 1.12 : 1);
	a.fog = some(m.fog) * (face ? 0.5 : 1) * (lightness(ground[0]) > 0.7 ? 0.75 : 1);
	a.open = some(m.open);
	a.focus = roll.pick([0.25, 0.35, 0.45, 0.3]);
	a.contrast = some(m.contrast || [1.05, 1.35]);
	a.detail = some(m.detail || [0.8, 1.15]) * (face ? 0.72 : 1);
	a.way = roll();

	// What else is in it.
	const second = m.second || m.styles;
	for (const i of [2, 3]) {
		for (let k = 0; k < 24; k++) {
			a[`model${i}`] = roll.weigh(m.models);
			a[`style${i}`] = a.layout === 'lens' ? roll.pick((dark ? ['chalk', 'xray', 'points', 'studio', 'night'] : ['engrave', 'pen', 'copy', 'studio', 'dots', 'plan', 'riso', 'fog', 'levels']).filter((n) => n !== a.style)) : roll.weigh(second);
			if (!refuses({ model: a.layout === 'lens' ? a.model : a[`model${i}`], style: a[`style${i}`], palette: a.palette, layout: '' }) && (k > 12 || a[`model${i}`] !== a.model)) break;
		}
		a[`modelSeed${i}`] = seedFrom(roll, 4);
	}
	a.layoutSeed = seedFrom(roll, 4);
	a.surface = roll.weigh(m.surface);
	a.relief = roll.between(0.6, 1);

	// Signs and trims are spice.
	a.mark = a.trim = 'none';
	const spice = roll();
	if (!face && spice < 0.15) a.mark = roll.weigh(wide ? { corner: 3, row: 2, stamp: 1.4 } : { corner: 4, stamp: 2, column: 2, row: 1.6, field: 1.5, big: 0.5 });
	else if (!face && spice < 0.235) a.trim = roll.weigh({ border: 2, foot: 2.2, side: 1.6, pair: 1.2, middle: wide ? 0 : 0.7 });
	else if (face && spice < 0.035) a.mark = 'big';
	if (a.layout === 'band' && a.mark === 'none' && a.trim === 'none' && roll.chance(0.3)) a.mark = roll.pick(['corner', 'row']);
	a.markSeed = seedFrom(roll, 4);

	// What happens to it.
	const effects = [];
	const add = (name, amount) => !effects.some(([n]) => n === name) && effects.push([name, amount]);
	if (m.always) add(roll.weigh(m.always), m.hard ? roll.between(0.4, 1) : manner === 'raster' ? roll.between(0.1, 0.6) : roll.between(0.3, 0.8));
	const n = roll.pick([0, 1, 1, 2, 2, 3].filter((k) => k <= m.most));
	// One thing may break it, two at most, and only one of them in blocks.
	const breaks = { sort: 1, mosh: 1, melt: 1, scan: 0.6, cells: 1, negative: 0.6 };
	const broken = () => effects.reduce((s, [e]) => s + (breaks[e] || 0), 0);
	for (let i = 0; i < n; i++) {
		const next = roll.weigh(m.effects);
		if (face && ['mosh', 'cells', 'melt', 'dew'].includes(next)) continue;
		if (breaks[next] && broken() + breaks[next] > 1.7) continue;
		if (next === 'scan' && ['window', 'disc', 'sheet'].includes(a.layout) && roll.chance(0.6)) continue;
		if (next === 'sort' && a.style === 'copy' && is(a.palette, 'chalk press paper')) continue;
		if (next === 'melt') {
			if (!is(a.model, 'facade marble foil') && a.palette !== 'biro') add(next, roll.between(0.15, 0.55));
			continue;
		}
		// A little of the colors apart is a lens; a lot is a trick.
		if (next === 'split' || next === 'misprint') {
			add(next, roll.between(0.1, 0.5));
			continue;
		}
		add(next, face ? roll.between(0.15, 0.5) : roll.between(0.2, 0.85));
	}
	// First what changes the picture, then what lies on it.
	const order = ['oil', 'melt', 'mosh', 'sort', 'scan', 'cells', 'negative', 'dither', 'bloom', 'tilt', 'split', 'misprint', 'tint', 'leak', 'folds', 'scratch', 'dust', 'tape', 'dew', 'wrap'];
	a.effects = effects.sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0]));
	a.exposure = roll.between(-0.1, 0.1);
	a.punch = some(m.punch);
	a.color = some(m.color);
	a.warmth = roll.between(-0.3, 0.4);
	a.grain = some(m.grain);
	a.edges = some(m.edges);
	a.faded = roll.chance(0.45) ? some(m.faded) : 0;
	a.chance = seedFrom(roll, 4);
	return a;
}
