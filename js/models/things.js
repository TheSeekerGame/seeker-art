// Lamps along a road.

import { Mesh, curve, BODY, SECOND, LAMP, GROUND } from '../mesh.js';
import { made } from './built.js';

const floor = (m, y = 0) => m.as(GROUND).with(() => m.at(0, y - 0.01, 0).box(40, 0.02, 40));

export function lamps(roll) {
	const m = new Mesh();
	const arms = roll.pick([1, 2]);
	for (let i = 0; i < 7; i++) m.with(() => {
		m.at(0.5 - i * 0.12, 0, 0.9 - i * 1.15);
		m.as(BODY).tube([[0, 0, 0], [0, 1, 0], [0, 1.9, 0]], (t) => 0.035 - t * 0.014, 10);
		for (let k = 0; k < arms; k++) {
			const s = k ? 1 : -1;
			m.as(BODY).tube(curve([[0, 1.88, 0], [s * 0.1, 2.08, 0], [s * 0.45, 2.12, 0]], 7), 0.017, 8);
			m.as(SECOND).with(() => m.at(s * 0.52, 2.11, 0).box(0.26, 0.05, 0.12, 0.016));
			m.as(LAMP).with(() => m.at(s * 0.52, 2.078, 0).box(0.2, 0.014, 0.09));
		}
	});
	floor(m);
	return { mesh: m, made: made('paint', { second: 'smooth' }), frame: { center: [0.1, 1.1, -0.6], radius: 1.7 } };
}
lamps.look = (roll) => ({ yaw: roll.between(-0.07, 0.07), pitch: roll.between(0.004, 0.03), fov: roll.pick([24, 40]), zoom: roll.between(0.95, 1.5), x: roll.between(-0.15, 0.15), depth: [1.6, 4] });

