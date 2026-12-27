// Where everything sits on the steering wheel (metres from its middle, x right, y up). The modeller (tools/model/wheel.mjs) builds the parts there, labels.js prints the words beside them.
export const BTN = [ // x, y, colour of the ring, colour of the cap, sign on the cap, word below
  [-.0891, .0451, 'green', 'black', 'N', 'N'], [-.0727, .0360, 'red', 'red', 'P', 'PIT'], [-.0896, .0211, 'orange', 'black', '+', 'OT'], [-.0727, .0127, 'blue', 'black', '', 'RADIO'], [-.0727, -.0109, 'white', 'white', '', 'MARK'], [-.0700, -.0344, 'orange', 'black', '–', 'BB–'],
  [.0891, .0451, 'red', 'black', '', 'FIRE'], [.0727, .0360, 'orange', 'orange', '', 'DRS'], [.0896, .0211, 'blue', 'black', 'OK', 'ACK'], [.0727, .0127, 'green', 'black', '', 'DRINK'], [.0727, -.0109, 'white', 'white', '', 'PL'], [.0700, -.0344, 'orange', 'black', '+', 'BB+']];
export const ROT = [[-.0411, -.0489, .0102, 'red', 'DIFF', 9, -.9], [0, -.0540, .0140, 'orange', 'STRAT', 12, .35], [.0411, -.0489, .0102, 'blue', 'BMIG', 9, 1.2]]; // x, y, radius of the knob, colour, word, places, where the pointer stands
export const THUMB = [[-.0936, -.0062, 'red', 'DIFF MID', '03'], [.0936, -.0062, 'blue', 'ENG BRK', '07']];
export const SCREEN = { x0: -.0523, x1: .0523, y0: -.0240, y1: .0348 }, LED = { n: 15, dx: .0061, y: .0420, side: [.0186, .0101, .0016, -.0069], sx: .0560 };
/* sheet with the printed words: covers this area of the front */
export const INK = { x: -.15, y: -.1, w: .30, h: .1875 };
