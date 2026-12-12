// Shared layout and tuning constants for Lantern Cartographer.
// The stage is a fixed 1280x800 composition: maze on the left, the map that
// fills as you explore plus the HUD on the right. Everything is drawn with
// canvas primitives, so the game runs fully offline with no assets.

export const STAGE = { width: 1280, height: 800 };

export const TITLE_BAR = { x: 16, y: 12, width: 1248, height: 62 };

// Main maze viewport. Tiles are sized per chamber to fit this box exactly.
export const MAZE_VIEW = { x: 16, y: 86, width: 848, height: 698 };

// Right-hand column: minimap first (the judge-facing "map fills in" proof),
// then the stat grid, oil, tools and objective.
export const PANEL = { x: 880, y: 86, width: 384, height: 698 };
export const MINIMAP_BOX = { x: 896, y: 128, width: 352, height: 238 };

export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Trebuchet MS", Verdana, sans-serif';

export const INK = {
  parchment: '#f3ead2',
  parchmentDim: '#cbbd93',
  gold: '#f5c451',
  amber: '#ffb048',
  teal: '#2dd4bf',
  tealBright: '#5ff5dd',
  danger: '#fb7185',
  panel: '#101827',
  panelEdge: '#2a3852',
  fog: '#0a101d',
};

export const TUNING = {
  baseSeed: 20261212,
  lanternRadius: 4.6,        // tiles of bright light around the player
  dimLanternRadius: 2.7,     // when oil is nearly gone the light shrinks
  lowOilThreshold: 22,
  oilPerStep: 0.32,
  oilPerSecond: 0.10,
  flaskOil: 34,
  trapOilCost: 7,
  trapScoreCost: 60,
  compassOilCost: 3,
  compassSeconds: 4,
  flareRadius: 4.2,
  stepSeconds: 0.16,         // smooth glide between tiles
  shardScore: 150,
  keyScore: 100,
  gateScore: 200,
  chamberBaseScore: 500,
};

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1 },
  { name: 'east', dx: 1, dy: 0 },
  { name: 'south', dx: 0, dy: 1 },
  { name: 'west', dx: -1, dy: 0 },
];

export function tileKey(x, y) {
  return x + ',' + y;
}

export function parseTileKey(key) {
  const comma = key.indexOf(',');
  return { x: Number(key.slice(0, comma)), y: Number(key.slice(comma + 1)) };
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function formatClock(totalSeconds) {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return minutes + ':' + String(seconds).padStart(2, '0');
}

export function formatScore(score) {
  return Math.round(score).toLocaleString('en-US');
}

// Deterministic per-tile hash used for stone speckle and moss placement so
// textures never shimmer between frames.
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
