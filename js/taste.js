// What goes with what. A roll picks a manner first, and the manner picks the rest from what
// is known to look well in it. Nothing here draws; it only settles the values of PARTS.

import { PALETTES, isDark, lightness } from './color.js';
import { seedFrom } from './dice.js';

// Lists with weights: 'name name*3 name*0.5'.
const pool = (text) => Object.fromEntries(text.trim().split(/\s+/).map((w) => {
	const [name, k = 1] = w.split('*');
	return [name, Number(k)];
}));

const BUILT = 'tower*1.3 facade*0.8 town*1.2 stairs*1.2 mast*0.8 gates*1.4 slabs*2.2 mass*2.4 silos*1.7 ramp*1.5 scaffold*1.5 rig*1.6 bridge*1.5 lamps*1.2';
const MACHINES = 'works*1.5 blades*0.3 cables*0.9';
const MATTER = 'strata*1.5 basalt*1.7 canyon*2 fracture*2 needles*1.3 strands*1.6 eaten*2 plume*1.9 tar*1.5 hollow*1.6 ice*1.6 sea*1.5 rocks*1.1 peaks*1.5 moon*1.2';
const LEFT = 'form*2.4 trees*1.3 liquid*1.2 foil*0.9 cage*0.3';

// A manner: how often, what it shows, how it is drawn, in which colors, laid out how, and
// what may happen to it after. [low, high] are rolled evenly.
const MANNERS = {
	// Things standing in fog.
	mist: {
		often: 15, space: 0.14,
		models: `${BUILT} canyon*2 sea*1.8 ice*1.6 peaks*2 trees*2 basalt*1.4 strata plume*1.6 eaten moon*0.5 works*0.5`,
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
		models: `${MATTER} ${MACHINES} ${LEFT} slabs*1.4 mass*1.4 ramp silos*0.8 stairs*0.8 gates*0.6`,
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
		models: `${LEFT} ${MATTER} slabs*1.8 mass*1.6 ramp*1.5 rig*1.5 gates*1.5 lamps*2 silos works*1.3 cables blades*0.25 scaffold bridge tower*0.8 town`,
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
		models: `${BUILT} ${MATTER} ${MACHINES} ${LEFT}`,
		styles: 'pen*2 dots*1.7 engrave*2 graphite*1.6 levels',
		palettes: 'paper*1.3 frost*1.2 cream*1.2 bottle*1.2 blush lichen press*1.3 ice chalk sand reed*0.6 fog*0.4 mustard*0.5 heather*0.6 clay*0.4',
		schemes: 'plain*3 quiet*1.5 white*1.5',
		layouts: 'full*6 figure*1.2 window*1.3 disc*0.6 sheet*1.1 twin*0.8 lens*1.1 echo*0.5 split*0.5 slices*0.5',
		fog: [0, 0.5], power: [1, 1], open: [0, 0], detail: [0.75, 1.2], contrast: [1, 1.5],
		surface: 'paper*3 squared*1.6 graph*1.2 lined*0.7 card cloth*0.4 newsprint*0.6 copied*0.6 plaster*0.3 contour',
		effects: 'folds*1.5 misprint*0.8 dust*0.8 scratch*0.5 tape*0.9 sort*0.5 scan*0.5 wrap*0.5 melt*0.4 negative*0.4', most: 2,
		grain: [0.1, 0.4], color: [0.8, 1], punch: [0, 0.2], faded: [0, 0.3], edges: [0, 0.25], space: 0.5,
	},
	// Flat inks from a small press.
	press: {
		often: 11,
		models: `${BUILT} ${MATTER} ${LEFT} works cables*0.5 blades*0.25`,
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
		models: `${BUILT} ${MATTER} ${LEFT} works cables*0.7 blades*0.2`,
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
		models: 'form*1.4 scaffold*1.4 rig*1.5 bridge*1.5 silos*1.4 mass*1.4 ramp*1.5 mast lamps*1.2 basalt*1.5 canyon*1.6 fracture*1.5 strata*1.4 hollow*1.6 eaten*1.2 plume*1.4 peaks*1.3 sea ice*1.3 trees moon*0.8 works*1.3 tar  cage*0.5 blades*0.25 cables*0.6 gates town*0.8 tower*0.8',
		styles: 'chalk*2 points*1.8 xray*1.8',
		palettes: 'coal ember moss*0.8 tarn navy*1.2 plum*1.1 rust steel*1.2 bone*1.2 marsh petrol*1.3 wine*1.2 ash*0.5',
		schemes: 'plain',
		layouts: 'full*6 twin*1.3 lens*0.7 window slices*0.6 disc*0.6 sheet*0.6',
		fog: [0, 0.5], power: [1, 1], open: [0, 0.03], detail: [0.8, 1.3], contrast: [1.1, 1.6],
		surface: 'plain*2 smoke plaster*0.6 graph*0.25 contour*0.6 card*0.3',
		effects: 'bloom*1.5 split*0.7 dust scratch*0.4 sort*0.8 scan*0.8 tilt*0.5 folds*0.6 mosh*0.4 wrap*0.5', most: 2,
		grain: [0.25, 0.65], color: [0.8, 1.1], punch: [0, 0.3], faded: [0, 0.35], edges: [0.1, 0.5],
	},
	// Different pictures in one.
	collage: {
		often: 10,
		models: `${BUILT} ${MATTER} ${MACHINES} ${LEFT}`,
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
		models: `${BUILT} ${MATTER} ${LEFT} works cables blades*0.2`,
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
		models: 'moon*1.5 lamps*1.8 rig*1.4 sea*1.3 ice*1.2 slabs*1.5 trees plume*1.3  eaten bridge*0.8',
		styles: 'night*2.5 points*0.8',
		palettes: 'ember tarn*1.2 navy rust*1.2 steel*1.2 bone marsh petrol*1.2 wine moss*0.7',
		schemes: 'plain',
		layouts: 'full', far: true,
		fog: [0, 0.4], power: [1, 1.5], open: [0.02, 0.12],
		surface: 'plain smoke',
		always: 'bloom', effects: 'split dust*0.8 scratch*0.6 tilt*0.6 leak*0.6', most: 1,
		grain: [0.4, 0.9], color: [0.8, 1.2], punch: [0, 0.2], faded: [0, 0.4], edges: [0.2, 0.6],
	},
	// Photographs made of three inks.
	raster: {
		often: 4,
		models: `${BUILT} ${MATTER}  liquid blades*0.2`,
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
	models: pool('form*3 blades*0.4 eaten*2 hollow*1.8 moon*1.5 plume*1.6 liquid*1.4 ice*1.1 works*1.2 rocks fracture*1.1 strands*1.2 foil*0.3 basalt*0.6 ramp*0.9 mass*0.6 slabs*0.5 tower*0.3 peaks*0.25'),
	layouts: pool('full*8 disc*0.9 figure*1.4 twin*0.9 split*0.6 slices*0.9 lens*0.9 band*0.3'),
	manners: pool('mist*0.6 studio*2.2 night*1.1 ink*1.5 press*1.7 copy*1.2 trace*1.1 wreck*0.5 raster*0.8'),
};
const BANNER = {
	models: pool('tower*1.2 town*1.3 mast gates*0.4 peaks*2 trees*1.8 rocks*0.8 cables*0.7 blades*0.15  liquid*0.9 foil*0.4 stairs*0.7 slabs*1.6 mass*1.8 silos*1.8 ramp*0.5 scaffold*1.6 rig*1.8 works*1.2 strata*1.6 basalt*1.6 canyon*0.6 fracture*1.4 needles*1.4 strands*1.6 eaten plume*1.3 tar hollow*0.9 ice*1.6 sea*2 moon lamps*1.6 bridge*2 facade*0.6'),
	layouts: pool('full*9 slices*0.8 figure*1.1 window*1.1 sheet*0.8 band*0.6 lens*0.7 disc*0.7'),
};

// Both pools at once.
const meet = (a, b, much = 1) => {
	const out = {};
	for (const k in a) if (b[k]) out[k] = a[k] * b[k] ** much;
	return Object.keys(out).length ? out : a;
};

const is = (v, text) => text.split(' ').includes(v);

// Pairs that do not work, and a few that somebody else has made already.
const STANDS_ON = 'sea ice rig bridge canyon ramp lamps basalt needles peaks town gates silos slabs mass scaffold';
function refuses(a) {
	const [model, style, palette, layout] = [a.model, a.style, a.palette, a.layout];
	if (model === 'tower' && style === 'fog' && is(palette, 'fog frost ash paper')) return true;
	if (is(model, 'peaks sea strata') && is(layout, 'window disc')) return true;
	if (is(model, 'foil liquid strands') && is(style, 'pen dots engrave graphite levels')) return true;
	if (is(model, 'liquid foil') && is(palette, 'paper chalk ash fog') && a.scheme !== 'bold') return true;
	if (is(model, 'rocks tower facade') && is(layout, 'sheet collage')) return true;
	if (model === 'trees' && is(style, 'dots graphite pen engrave plan')) return true;
	if (model === 'blades' && (is(palette, 'oxide rust ice frost') || a.scheme === 'bold')) return true;
	// Solid things are for solid styles, and threads are not for flat ones.
	if (is(model, 'strands needles scaffold') && is(style, 'riso cut copy levels plan dots graphite')) return true;
	if (is(model, 'needles strands') && is(style, 'chalk points xray')) return true;
	if (is(model, 'lamps mast') && is(style, 'levels graphite dots')) return true;
	if (is(model, 'plume eaten') && style === 'plan') return true;
	if (is(model, STANDS_ON) && is(layout, 'figure echo')) return true;
	if (is(model, 'strata fracture strands facade foil') && is(layout, 'figure echo')) return true;
	// The two halves of something soft look back at you.
	if (layout === 'twin' && is(model, 'plume eaten liquid form tar moon rocks ice foil fracture hollow cables trees')) return true;
	if (is(model, 'sea') && is(style, 'studio riso cut') && lightness(PALETTES[palette][0]) > 0.5) return true;
	if (style === 'night' && a.scheme === 'dark' && !is(model, 'liquid tar foil')) return true;
	if (is(model, 'slabs gates') && style === 'night' && is(palette, 'ember rust wine')) return true;
	// Dark things on a dark ground, in fog or in flat light, are mud.
	if (a.scheme === 'dark' && is(style, 'fog studio copy') && isDark(PALETTES[palette])) return true;
	if (is(style, 'studio') && is(model, 'trees mast cage lamps') && a.scheme === 'quiet') return true;
	if (is(style, 'night chalk points xray') && !isDark(PALETTES[palette])) return true;
	if (a.face && style === 'night' && a.scheme === 'dark') return true;
	// White things in pale fog are not there; white ones lose their form in three inks.
	if (a.scheme === 'white' && style === 'fog' && lightness(PALETTES[palette][0]) > 0.5) return true;
	if (a.manner === 'raster' && (a.scheme === 'white' || is(model, 'trees mast cage cables stairs scaffold needles strands lamps'))) return true;
	// Thin things drown in a screen of dots or in flat shapes.
	if (is(model, 'mast cage') && is(style, 'riso cut copy dots graphite')) return true;
	if (is(model, 'foil facade') && is(style, 'levels plan xray cut points chalk')) return true;
	if (is(model, 'foil facade') && is(layout, 'figure echo')) return true;
	if (model === 'cables' && style === 'levels') return true;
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
		const all = is(a.model, `${STANDS_ON} trees foil facade strata fracture strands`);
		a.x = all ? roll.between(0.1, 0.9) : roll.between(0.75, 2);
		a.zoom = all ? roll.between(1, 1.6) : roll.between(1, 2);
		if (['figure', 'window', 'disc'].includes(a.layout)) {
			a.x = a.layout === 'figure' ? 0.95 : 0;
			a.zoom = roll.between(0.95, 1.2);
		}
	} else if (!face && a.layout === 'full' && roll.chance(m.space ?? 0.2) && !is(a.model, 'facade foil gates fracture strands strata canyon needles ramp tar sea')) {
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
	if (is(a.surface, 'squared graph') && is(a.layout, 'sheet collage split')) a.surface = 'paper';
	a.relief = roll.between(0.6, 1);

	// Signs and trims are spice, and little of it.
	a.mark = a.trim = 'none';
	const spice = roll();
	if (!face && spice < 0.08) a.mark = roll.weigh({ sign: 4, few: 2.4, seal: 1.6, poles: 1.2 });
	else if (!face && spice < 0.13) a.trim = roll.weigh({ foot: 2.4, head: 1.6, side: 1.6, frame: 1, horizon: wide ? 0 : 0.6 });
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
			if (!is(a.model, 'facade foil strands')) add(next, roll.between(0.15, 0.55));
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
