// Every model by its name. The order is the order in codes: new ones go to the end.

import * as built from './models/built.js';
import * as machines from './models/machines.js';
import * as grown from './models/grown.js';
import * as fields from './models/fields.js';

const { tower, facade, town, stairs, mast, gates } = built;
const { stack, hoses, craft, blades, speakers, cables, totem } = machines;
const { rocks, peaks, trees, plants, foil, shards, web, spine, shell, cage, rings, swarm, veils } = grown;
const { liquid, marble, head } = fields;

export const MODELS = { tower, facade, town, stairs, mast, gates, stack, hoses, craft, blades, speakers, cables, totem, rocks, peaks, trees, plants, foil, shards, web, spine, shell, cage, rings, swarm, veils, liquid, marble, head };
export const MODEL_NAMES = Object.keys(MODELS);
