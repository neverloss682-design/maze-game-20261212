// The six chambers of the descent. Each one is bigger, denser with traps and
// stingier with oil than the last, and each wears its own palette so progress
// is visible at a glance. The exit is always teal-and-gold: whatever the
// chamber's mood, the way out is the easiest thing on screen to find.

export const CHAMBERS = [
  {
    name: 'Flooded Steps',
    subtitle: 'Learn the lantern. Trust the map.',
    width: 15, height: 11, braid: 0.16,
    traps: 3, shards: 4, flasks: 2, inks: 1,
    parSeconds: 75, parSteps: 95, startOil: 100,
    gateName: 'Tide Gate', gateColor: '#38bdf8',
    palette: {
      floorA: '#35687e', floorB: '#2b566b', floorLine: '#16303d',
      wallTop: '#4d7d94', wallFace: '#2c4f63', wallEdge: '#79aec4',
      accent: '#2dd4bf', speckle: '#9fd8e8', glow: 'rgba(45,212,191,0.20)',
    },
  },
  {
    name: 'Mossbound Gallery',
    subtitle: 'Green dark, soft stone, first wrong turns.',
    width: 19, height: 13, braid: 0.14,
    traps: 5, shards: 5, flasks: 2, inks: 2,
    parSeconds: 110, parSteps: 140, startOil: 100,
    gateName: 'Root Gate', gateColor: '#4ade80',
    palette: {
      floorA: '#3d6647', floorB: '#33573c', floorLine: '#182b1e',
      wallTop: '#5d8a5f', wallFace: '#35543a', wallEdge: '#93c493',
      accent: '#a3e635', speckle: '#c9f0b3', glow: 'rgba(163,230,53,0.16)',
    },
  },
  {
    name: 'Ember Vault',
    subtitle: 'Hot stone. The gate drinks the light.',
    width: 21, height: 15, braid: 0.13,
    traps: 8, shards: 6, flasks: 3, inks: 2,
    parSeconds: 150, parSteps: 190, startOil: 96,
    gateName: 'Ember Gate', gateColor: '#fb923c',
    palette: {
      floorA: '#6b4a30', floorB: '#5a3d28', floorLine: '#2b1c14',
      wallTop: '#8a5a3b', wallFace: '#57371f', wallEdge: '#d99a5b',
      accent: '#ffb048', speckle: '#ffd9a0', glow: 'rgba(255,140,40,0.22)',
    },
  },
  {
    name: 'Frost Archive',
    subtitle: 'Every corridor remembers being read.',
    width: 25, height: 17, braid: 0.12,
    traps: 11, shards: 7, flasks: 3, inks: 2,
    parSeconds: 195, parSteps: 250, startOil: 94,
    gateName: 'Rime Gate', gateColor: '#a5f3fc',
    palette: {
      floorA: '#466d8f', floorB: '#3a5c7a', floorLine: '#1d2f42',
      wallTop: '#7fa6c4', wallFace: '#476a89', wallEdge: '#c4e2f5',
      accent: '#7dd3fc', speckle: '#e8f7ff', glow: 'rgba(125,211,252,0.20)',
    },
  },
  {
    name: 'Thorn Hollow',
    subtitle: 'Wrong turns bite here. Mark your chalk.',
    width: 27, height: 19, braid: 0.11,
    traps: 15, shards: 8, flasks: 4, inks: 3,
    parSeconds: 240, parSteps: 320, startOil: 92,
    gateName: 'Thorn Gate', gateColor: '#f472b6',
    palette: {
      floorA: '#553f68', floorB: '#47355a', floorLine: '#22162e',
      wallTop: '#6b4d85', wallFace: '#453058', wallEdge: '#a97fc4',
      accent: '#f472b6', speckle: '#f5c6e0', glow: 'rgba(244,114,182,0.18)',
    },
  },
  {
    name: 'Crown of Echoes',
    subtitle: 'The last map. Draw it like you mean it.',
    width: 31, height: 21, braid: 0.10,
    traps: 19, shards: 10, flasks: 4, inks: 3,
    parSeconds: 300, parSteps: 410, startOil: 90,
    gateName: 'Crown Gate', gateColor: '#f5c451',
    palette: {
      floorA: '#504a73', floorB: '#423c61', floorLine: '#201c33',
      wallTop: '#6d639b', wallFace: '#453d6b', wallEdge: '#b3a6e0',
      accent: '#f5c451', speckle: '#ffe9b0', glow: 'rgba(245,196,81,0.20)',
    },
  },
];

export function chamberAt(index) {
  return CHAMBERS[Math.max(0, Math.min(CHAMBERS.length - 1, index))];
}

// Stars reward the cartographer's virtues: fast, few steps, oil to spare.
export function starsForChamber(chamber, seconds, steps, oilLeft) {
  let stars = 1;
  if (seconds <= chamber.parSeconds && steps <= chamber.parSteps) stars += 1;
  if (seconds <= chamber.parSeconds * 0.8 && oilLeft >= 35) stars += 1;
  return stars;
}
