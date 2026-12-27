// Sizes and places that several parts of the car share. Metres; x right, y up, z backwards; the front axle is at z = -1.96, the rear axle at 1.64.
export const HUB = { FL: [-.82, .352, -1.96], FR: [.82, .352, -1.96], RL: [-.795, .358, 1.64], RR: [.795, .358, 1.64] }, TYRE = { F: { R: .360, w: .305 }, R: { R: .360, w: .405 } }, BEND = [-.050, .050, -.026, .026];
export const STEER = [0, .692, -.5555], TILT = .25, HEAD = [0, .792, -.092], EYE = [0, .865, .03];
/* eyes of the mirrors: middle of the glass (right side) and half its size */
export const GLASS = { c: [.572, .750, -.655], hw: .094, hh: .031 };
/* front end of the cockpit opening, foot of the halo */
export const OPEN = { z0: -.865, z1: .21 }, FOOT = [0, .668, -1.075];
/* the halo's ring, right half, from the front to its end on the body */
export const HALO = [[0, .943, -.752], [.090, .9434, -.739], [.176, .9450, -.692], [.242, .9475, -.606], [.284, .9495, -.484], [.306, .9500, -.330], [.314, .9460, -.145], [.313, .9300, .030], [.305, .8960, .165], [.288, .8420, .270], [.268, .7800, .338], [.246, .7150, .386], [.222, .6400, .428]];
/* front suspension, right side: [where it starts on the body, where it ends at the wheel] */
export const SUSF = { up1: [[.096, .440, -2.215], [.655, .515, -1.985]], up2: [[.182, .545, -1.600], [.655, .515, -1.955]], lo1: [[.088, .250, -2.200], [.672, .205, -1.985]], lo2: [[.168, .262, -1.520], [.672, .205, -1.950]], push: [[.118, .508, -1.900], [.610, .235, -1.945]], rod: [[.116, .420, -2.150], [.655, .432, -2.090]] };
export const SUSR = { up1: [[.150, .420, 1.300], [.590, .490, 1.620]], up2: [[.095, .440, 1.900], [.590, .490, 1.655]], lo1: [[.150, .170, 1.180], [.600, .215, 1.615]], lo2: [[.110, .180, 1.900], [.600, .215, 1.660]], push: [[.150, .180, 1.560], [.560, .470, 1.645]], rod: [[.110, .300, 1.930], [.600, .335, 1.770]] };
