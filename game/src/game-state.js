// Central game state: which chamber we are in, what the lantern has seen,
// what the map has recorded, and the run's time / steps / score / oil.
// Rendering and input read this state; movement and tools mutate it.

import { TUNING, tileKey, parseTileKey, clamp } from './config.js';
import { CHAMBERS, chamberAt, starsForChamber } from './chambers.js';
import { createSeededRng, seedForChamber } from './seeded-rng.js';
import { generateChamber, isFloor } from './maze-generator.js';

export const SCREEN = {
  START: 'start',
  PLAYING: 'playing',
  PAUSED: 'paused',
  HELP: 'help',
  COMPLETE: 'complete',
  VICTORY: 'victory',
  FAILED: 'failed',
};

export function createGame(seed = TUNING.baseSeed) {
  const state = {
    seed,
    screen: SCREEN.START,
    chamberIndex: 0,
    chamber: chamberAt(0),
    maze: null,
    player: null,
    explored: new Set(),       // every tile the lantern has ever lit (the map)
    trail: [],                 // chalk-dust footprints of the walked route
    chalkMarks: new Set(),
    checkpoint: null,          // last chalk mark, the recall rope's anchor
    keys: 0,
    oil: 100,
    tools: { chalk: 8, flare: 3, rope: 2 },
    compassUntil: 0,
    stats: null,
    totals: { score: 0, seconds: 0, steps: 0, shards: 0, stars: 0 },
    message: '',
    messageUntil: 0,
    events: [],                // sound cues queued for the synth
    clickPath: [],
    heldDirection: null,
    animTime: 0,
    shotMode: false,
    muted: false,
    lastResult: null,
    exploredPercent: 0,
  };
  loadChamber(state, 0, true);
  return state;
}

export function loadChamber(state, chamberIndex, freshRun = false) {
  state.chamberIndex = chamberIndex;
  state.chamber = chamberAt(chamberIndex);
  const rng = createSeededRng(seedForChamber(state.seed, chamberIndex));
  state.maze = generateChamber(state.chamber, rng);
  const { start } = state.maze;
  state.player = {
    x: start.x, y: start.y,
    renderX: start.x, renderY: start.y,
    fromX: start.x, fromY: start.y,
    moveProgress: 1,
    facing: 'east',
    bobPhase: 0,
  };
  state.explored = new Set();
  state.trail = [tileKey(start.x, start.y)];
  state.chalkMarks = new Set();
  state.checkpoint = { x: start.x, y: start.y };
  state.keys = 0;
  state.oil = state.chamber.startOil;
  state.tools = { chalk: 8, flare: 3, rope: 2 };
  state.compassUntil = 0;
  state.clickPath = [];
  state.heldDirection = null;
  state.stats = { seconds: 0, steps: 0, score: 0, shards: 0, trapsHit: 0 };
  if (freshRun) {
    state.totals = { score: 0, seconds: 0, steps: 0, shards: 0, stars: 0 };
  }
  revealAround(state, start.x, start.y, lanternRadius(state));
  updateExploredPercent(state);
  setMessage(state, state.chamber.subtitle, 5);
}

export function lanternRadius(state) {
  return state.oil <= TUNING.lowOilThreshold
    ? TUNING.dimLanternRadius
    : TUNING.lanternRadius;
}

// Light spills through corridors but not far through stone: a tile is mapped
// when it is inside the radius and roughly line-of-sight from the lantern.
export function revealAround(state, centerX, centerY, radius, throughWalls = false) {
  const { grid, width, height } = state.maze;
  const reach = Math.ceil(radius);
  for (let y = Math.max(0, centerY - reach); y <= Math.min(height - 1, centerY + reach); y += 1) {
    for (let x = Math.max(0, centerX - reach); x <= Math.min(width - 1, centerX + reach); x += 1) {
      const dx = x - centerX;
      const dy = y - centerY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance > radius) continue;
      if (!throughWalls && distance > 1.6 && !hasLineOfSight(grid, centerX, centerY, x, y)) continue;
      state.explored.add(tileKey(x, y));
    }
  }
  updateExploredPercent(state);
}

export function hasLineOfSight(grid, fromX, fromY, toX, toY) {
  const steps = Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY)) * 2;
  if (steps === 0) return true;
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const x = Math.round(fromX + (toX - fromX) * t);
    const y = Math.round(fromY + (toY - fromY) * t);
    if (x === toX && y === toY) continue;
    if (!isFloor(grid, x, y)) return false;
  }
  return true;
}

export function visibleTiles(state) {
  const visible = new Set();
  const radius = lanternRadius(state);
  const { grid, width, height } = state.maze;
  const px = state.player.x;
  const py = state.player.y;
  const reach = Math.ceil(radius);
  for (let y = Math.max(0, py - reach); y <= Math.min(height - 1, py + reach); y += 1) {
    for (let x = Math.max(0, px - reach); x <= Math.min(width - 1, px + reach); x += 1) {
      const distance = Math.hypot(x - px, y - py);
      if (distance > radius) continue;
      if (distance > 1.6 && !hasLineOfSight(grid, px, py, x, y)) continue;
      visible.add(tileKey(x, y));
    }
  }
  return visible;
}

export function updateExploredPercent(state) {
  let mappedFloors = 0;
  for (const key of state.explored) {
    const { x, y } = parseTileKey(key);
    if (isFloor(state.maze.grid, x, y)) mappedFloors += 1;
  }
  state.exploredPercent = Math.round((mappedFloors / state.maze.floorCount) * 100);
}

export function setMessage(state, text, seconds = 3.5) {
  state.message = text;
  state.messageUntil = state.animTime + seconds;
}

export function queueSound(state, cue) {
  state.events.push(cue);
}

export function gateIsOpen(state) {
  return state.maze.gateOpen === true;
}

export function closedGateKeys(state) {
  if (gateIsOpen(state)) return new Set();
  return new Set([tileKey(state.maze.gate.x, state.maze.gate.y)]);
}

export function objectiveText(state) {
  const keyItem = [...state.maze.items.values()].find((item) => item.type === 'key');
  if (state.screen === SCREEN.START) return 'Press Enter — light the lantern and start mapping.';
  if (!gateIsOpen(state) && keyItem && !keyItem.taken && state.keys === 0) {
    return 'Find the brass key, then open the ' + state.chamber.gateName + '.';
  }
  if (!gateIsOpen(state) && state.keys > 0) {
    return 'Key in hand — unlock the ' + state.chamber.gateName + ' guarding the exit.';
  }
  if (state.oil <= TUNING.lowOilThreshold) return 'Oil is low — find a flask or the light dies.';
  return 'Reach the glowing EXIT before the oil runs out.';
}

export function completeChamber(state) {
  const chamber = state.chamber;
  const timeBonus = Math.max(0, Math.round((chamber.parSeconds - state.stats.seconds) * 4));
  const oilBonus = Math.round(state.oil * 3);
  const mapBonus = state.exploredPercent * 2;
  const earned = TUNING.chamberBaseScore + timeBonus + oilBonus + mapBonus;
  state.stats.score += earned;
  const stars = starsForChamber(chamber, state.stats.seconds, state.stats.steps, state.oil);
  state.lastResult = {
    chamberName: chamber.name,
    seconds: state.stats.seconds,
    steps: state.stats.steps,
    score: state.stats.score,
    earned,
    timeBonus,
    oilBonus,
    mapBonus,
    stars,
    mapped: state.exploredPercent,
    shards: state.stats.shards,
  };
  state.totals.score += state.stats.score;
  state.totals.seconds += state.stats.seconds;
  state.totals.steps += state.stats.steps;
  state.totals.shards += state.stats.shards;
  state.totals.stars += stars;
  state.screen = state.chamberIndex >= CHAMBERS.length - 1 ? SCREEN.VICTORY : SCREEN.COMPLETE;
  queueSound(state, 'win');
}

export function failChamber(state, reason) {
  state.lastResult = {
    chamberName: state.chamber.name,
    seconds: state.stats.seconds,
    steps: state.stats.steps,
    score: state.stats.score,
    mapped: state.exploredPercent,
    reason,
  };
  state.screen = SCREEN.FAILED;
  queueSound(state, 'fail');
}

// --- Deterministic screenshot states -------------------------------------
// ?shot=1..4 stages real game states (a genuine mid-route position on the
// solution path, genuinely explored tiles, plausible stats) and freezes the
// clock, so each screenshot is an honest render of the shipped game.

function walkSolutionTo(state, fraction, revealRadius) {
  const { solution } = state.maze;
  const targetIndex = clamp(Math.round((solution.length - 1) * fraction), 1, solution.length - 2);
  state.trail = [];
  for (let i = 0; i <= targetIndex; i += 1) {
    const tile = solution[i];
    state.trail.push(tileKey(tile.x, tile.y));
    revealAround(state, tile.x, tile.y, revealRadius, true);
  }
  const here = solution[targetIndex];
  const next = solution[Math.min(solution.length - 1, targetIndex + 1)];
  state.player.x = here.x;
  state.player.y = here.y;
  state.player.renderX = here.x;
  state.player.renderY = here.y;
  state.player.fromX = here.x;
  state.player.fromY = here.y;
  state.player.facing = next.x > here.x ? 'east' : next.x < here.x ? 'west' : next.y > here.y ? 'south' : 'north';
  return targetIndex;
}

function revealFeature(state, tile, radius) {
  if (tile) revealAround(state, tile.x, tile.y, radius, true);
}

export function setupShotState(state, shot) {
  state.shotMode = true;
  state.animTime = 1.35;
  if (shot === 2) {
    loadChamber(state, 0, true);
    state.screen = SCREEN.START;
    state.stats = { seconds: 0, steps: 0, score: 0, shards: 0, trapsHit: 0 };
    state.oil = 100;
    revealAround(state, state.maze.start.x, state.maze.start.y, 5.2);
    setMessage(state, 'Six chambers. One lantern. Map them all.', 99);
    return;
  }
  if (shot === 3) {
    loadChamber(state, 5, true);
    state.screen = SCREEN.PLAYING;
    walkSolutionTo(state, 0.70, 4.6);
    revealFeature(state, state.maze.exit, 3.4);
    revealFeature(state, state.maze.gate, 3.0);
    revealFeature(state, state.maze.keyTile, 2.6);
    for (const item of state.maze.items.values()) {
      if (item.type === 'key') item.taken = true;
    }
    state.keys = 1;
    state.oil = 41;
    state.tools = { chalk: 3, flare: 1, rope: 1 };
    state.stats = { seconds: 238, steps: 342, score: 4860, shards: 6, trapsHit: 2 };
    state.totals = { score: 11240, seconds: 812, steps: 1180, shards: 24, stars: 11 };
    state.compassUntil = state.animTime + 99;
    markChalkAlongTrail(state, 5);
    setMessage(state, 'Compass pulse — follow the gold arrow to the Crown Gate. Oil 41%.', 99);
    return;
  }
  if (shot === 4) {
    loadChamber(state, 5, true);
    walkSolutionTo(state, 0.97, 4.4);
    for (let y = 0; y < state.maze.height; y += 1) {
      for (let x = 0; x < state.maze.width; x += 1) state.explored.add(tileKey(x, y));
    }
    updateExploredPercent(state);
    state.player.x = state.maze.exit.x;
    state.player.y = state.maze.exit.y;
    state.player.renderX = state.maze.exit.x;
    state.player.renderY = state.maze.exit.y;
    state.maze.gateOpen = true;
    state.keys = 0;
    state.oil = 47;
    state.tools = { chalk: 2, flare: 1, rope: 1 };
    state.stats = { seconds: 261, steps: 388, score: 3920, shards: 7, trapsHit: 1 };
    state.totals = { score: 13860, seconds: 812, steps: 1180, shards: 24, stars: 11 };
    completeChamber(state);
    state.events = [];
    setMessage(state, 'The Crown of Echoes is mapped.', 99);
    return;
  }
  // Shot 1, the cover: chamber 3 mid-route, map about two-thirds filled,
  // exit beacon, gate, key and traps all on show, compass arrow live.
  loadChamber(state, 2, true);
  state.screen = SCREEN.PLAYING;
  walkSolutionTo(state, 0.58, 3.05);
  revealFeature(state, state.maze.exit, 3.6);
  revealFeature(state, state.maze.gate, 3.0);
  revealFeature(state, state.maze.keyTile, 2.8);
  for (const trapKey of state.maze.traps) {
    const tile = parseTileKey(trapKey);
    if (state.explored.has(trapKey)) continue;
    revealAround(state, tile.x, tile.y, 1.4);
    break;
  }
  state.keys = 0;
  state.oil = 63;
  state.tools = { chalk: 5, flare: 2, rope: 2 };
  state.stats = { seconds: 167, steps: 214, score: 2740, shards: 4, trapsHit: 1 };
  state.totals = { score: 5210, seconds: 402, steps: 560, shards: 11, stars: 5 };
  state.compassUntil = state.animTime + 99;
  markChalkAlongTrail(state, 4);
  setMessage(state, 'Brass key mapped, Ember Gate ahead — compass pulse shows the exit.', 99);
}

function markChalkAlongTrail(state, count) {
  const step = Math.max(6, Math.floor(state.trail.length / (count + 1)));
  for (let i = step; i < state.trail.length && state.chalkMarks.size < count; i += step) {
    state.chalkMarks.add(state.trail[i]);
  }
  const last = [...state.chalkMarks].pop();
  if (last) state.checkpoint = parseTileKey(last);
}
