// Every model by its name. The order is the order in codes: new ones go to the end.

import * as built from './models/built.js';
import * as heavy from './models/heavy.js';
import * as matter from './models/matter.js';
import * as machines from './models/machines.js';
import * as grown from './models/grown.js';
import * as fields from './models/fields.js';
import * as things from './models/things.js';
import * as places from './models/places.js';

const { tower, facade, town, stairs, mast, gates } = built;
const { slabs, mass, silos, ramp, scaffold, rig, works } = heavy;
const { strata, basalt, canyon, fracture, needles, strands } = matter;
const { blades, cables } = machines;
const { rocks, peaks, trees, foil, cage } = grown;
const { liquid, form, eaten, plume, tar, hollow } = fields;
const { lamps } = things;
const { bridge, moon, sea, ice } = places;

export const MODELS = {
	tower, facade, town, stairs, mast, gates,
	slabs, mass, silos, ramp, scaffold, rig, works,
	strata, basalt, canyon, fracture, needles, strands,
	blades, cables,
	rocks, peaks, trees, foil, cage,
	liquid, form, eaten, plume, tar, hollow,
	lamps, bridge, moon, sea, ice,
};
export const MODEL_NAMES = Object.keys(MODELS);
