// Colors, and the sets of them that go together.
//
// A palette is the ground, the ink, two colors for things, one accent, and the light. Most
// of a picture is the first four; the accent is for little of it.

export const toLinear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
export const lightness = (hex) => {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
	return r * 0.3 + g * 0.59 + b * 0.11;
};

// The order is the order in codes: new ones go to the end.
export const PALETTES = {
	coal: ['#0c0c0d', '#050506', '#8b8d8f', '#4c4f53', '#d4412c', '#eef0f2'],
	ember: ['#130b09', '#060303', '#8a7468', '#4a3730', '#f0603e', '#ffdcc8'],
	moss: ['#0b0d08', '#040502', '#83866f', '#4a4d3b', '#c3c83e', '#eef0cc'],
	tarn: ['#08110f', '#030606', '#74908d', '#35514f', '#a8ded2', '#dcf4f0'],
	navy: ['#111a30', '#060a14', '#8c9ba8', '#465a70', '#e0b04a', '#e3ebf2'],
	plum: ['#120b13', '#060307', '#897689', '#4c3b52', '#e48ba6', '#f5e6ef'],
	rust: ['#15100b', '#070503', '#a68f7a', '#674b37', '#d5772c', '#ffe8cd'],
	steel: ['#12161a', '#06080a', '#a4b0b8', '#55636e', '#5b7cf0', '#e8f0f6'],
	bone: ['#080808', '#020202', '#d6d0c3', '#837d71', '#b43a2c', '#fff8e9'],
	marsh: ['#0c110d', '#050705', '#93a08e', '#4c584a', '#d3a440', '#eff3e6'],
	fog: ['#949b9a', '#14171a', '#7e8382', '#565c5c', '#bf4030', '#ffffff'],
	reed: ['#98a393', '#121814', '#6c786a', '#414c43', '#d9a23c', '#f8fbf0'],
	clay: ['#ac6249', '#190e0a', '#d6b49d', '#77402e', '#efe3d1', '#fff1e0'],
	slate: ['#40587f', '#0a0f1a', '#c3ced9', '#7389a8', '#e9ab52', '#f3f6fa'],
	mustard: ['#bf963e', '#16110a', '#ece0c2', '#83601f', '#22384a', '#fff7e2'],
	oxide: ['#982a20', '#120403', '#d3b9ae', '#60150f', '#f1e6db', '#ffebdf'],
	paper: ['#e6e4dd', '#151515', '#c9c6be', '#86837c', '#d8792a', '#ffffff'],
	frost: ['#dbe1e4', '#15212c', '#b3bfc6', '#73838e', '#2b4bb5', '#ffffff'],
	cream: ['#eadfca', '#2b2238', '#d3c2a3', '#9a8468', '#b8682c', '#fffaf0'],
	bottle: ['#e6e6da', '#17473a', '#c2cdbf', '#7c9c8a', '#c9803a', '#ffffff'],
	blush: ['#e2cfcc', '#1a1418', '#c9abaa', '#8f6f70', '#2f6650', '#fff6f4'],
	lichen: ['#c3cbbd', '#121713', '#a3ad9d', '#667263', '#7c3c5c', '#fbfdf6'],
	press: ['#d6cfbf', '#1a1815', '#b9b09c', '#7d7564', '#2e5d61', '#fffdf5'],
	ice: ['#cfdbe4', '#0d1924', '#a3b8c6', '#587488', '#dd5a33', '#fbfdff'],
	chalk: ['#f1f0ec', '#0d0d0e', '#d4d2cd', '#9c9a96', '#dfae2f', '#ffffff'],
	sand: ['#d5c3a5', '#211a12', '#bca37d', '#84694a', '#34506b', '#fff9ec'],
	heather: ['#b6b2c2', '#16131d', '#9893a8', '#635d7a', '#d8ca52', '#faf9ff'],
	petrol: ['#1d3a3e', '#070f10', '#b2c0ba', '#54787a', '#e2a07a', '#eef7f3'],
	wine: ['#3a1219', '#0d0406', '#c2a5a0', '#70333b', '#e9d9c4', '#fff0e8'],
	ash: ['#4b4c4d', '#0c0c0d', '#a5a6a6', '#747576', '#e6e2d8', '#ffffff'],
};
export const PALETTE_NAMES = Object.keys(PALETTES);
export const isDark = (p) => lightness(p[0]) < 0.3;
export const isPale = (p) => lightness(p[0]) > 0.72;
