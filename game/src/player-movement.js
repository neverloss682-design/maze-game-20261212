// Player movement: smooth tile-to-tile glides for keyboard play, and
// click-to-walk pathfinding that prices spike traps so a click never routes
// the cartographer over spikes when a safe corridor exists. Arriving on a
// tile is where the costs land: steps, oil, traps, pickups, gates, exit.

import { TUNING, tileKey, clamp } from './config.js';
import { isFloor, findCarefulPath } from './maze-generator.js';
import {
  SCREEN, revealAround, lanternRadius, setMessage, queueSound,
  closedGateKeys, completeChamber, failChamber,
} from './game-state.js';

export function isPassable(state, x, y) {
  if (!isFloor(state.maze.grid, x, y)) return false;
  const gate = state.maze.gate;
  if (x === gate.x && y === gate.y && !state.maze.gateOpen) return state.keys > 0;
  return true;
}

function facingFor(dx, dy) {
  if (dx > 0) return 'east';
  if (dx < 0) return 'west';
  return dy > 0 ? 'south' : 'north';
}

// Begin one step. Returns true when the glide started.
export function tryStep(state, dx, dy) {
  if (state.screen !== SCREEN.PLAYING) return false;
  const player = state.player;
  if (player.moveProgress < 1) return false;
  player.facing = facingFor(dx, dy);
  const targetX = player.x + dx;
  const targetY = player.y + dy;
  const gate = state.maze.gate;
  if (targetX === gate.x && targetY === gate.y && !state.maze.gateOpen) {
    if (state.keys <= 0) {
      setMessage(state, 'Locked — the ' + state.chamber.gateName + ' needs the brass key.');
      queueSound(state, 'locked');
      return false;
    }
    state.keys -= 1;
    state.maze.gateOpen = true;
    state.stats.score += TUNING.gateScore;
    setMessage(state, state.chamber.gateName + ' unlocked. The exit is close now.');
    queueSound(state, 'gate');
  }
  if (!isFloor(state.maze.grid, targetX, targetY)) {
    queueSound(state, 'bump');
    return false;
  }
  player.fromX = player.x;
  player.fromY = player.y;
  player.x = targetX;
  player.y = targetY;
  player.moveProgress = 0;
  return true;
}

// Click-to-walk: pathfind to the clicked tile (gate counts as passable only
// with a key in hand) and queue the steps.
export function walkToTile(state, targetX, targetY) {
  if (state.screen !== SCREEN.PLAYING) return false;
  if (!isFloor(state.maze.grid, targetX, targetY)) return false;
  const blocked = state.keys > 0 ? new Set() : closedGateKeys(state);
  const path = findCarefulPath(
    state.maze.grid,
    { x: state.player.x, y: state.player.y },
    { x: targetX, y: targetY },
    blocked,
    state.maze.traps,
  );
  if (!path || path.length < 2) {
    if (path && path.length === 1) return true;
    setMessage(state, 'No route there yet — the map only knows what the lantern has seen.');
    queueSound(state, 'locked');
    return false;
  }
  state.clickPath = path.slice(1);
  queueSound(state, 'click');
  return true;
}

function arriveOnTile(state) {
  const player = state.player;
  const key = tileKey(player.x, player.y);
  state.stats.steps += 1;
  state.oil = clamp(state.oil - TUNING.oilPerStep, 0, 100);
  if (state.trail[state.trail.length - 1] !== key) state.trail.push(key);
  if (state.trail.length > 900) state.trail.splice(0, state.trail.length - 900);
  revealAround(state, player.x, player.y, lanternRadius(state));
  queueSound(state, 'step');

  const item = state.maze.items.get(key);
  if (item && !item.taken) collectItem(state, item);

  if (state.maze.traps.has(key)) springTrap(state);

  if (player.x === state.maze.exit.x && player.y === state.maze.exit.y) {
    completeChamber(state);
    return;
  }
  if (state.oil <= 0 && state.screen === SCREEN.PLAYING) {
    failChamber(state, 'The lantern drank its last drop of oil.');
  }
}

function collectItem(state, item) {
  item.taken = true;
  if (item.type === 'key') {
    state.keys += 1;
    state.stats.score += TUNING.keyScore;
    setMessage(state, 'Brass key claimed — now open the ' + state.chamber.gateName + '.');
    queueSound(state, 'key');
  } else if (item.type === 'flask') {
    state.oil = clamp(state.oil + TUNING.flaskOil, 0, 100);
    setMessage(state, 'Oil flask — lantern refilled to ' + Math.round(state.oil) + '%.');
    queueSound(state, 'flask');
  } else if (item.type === 'shard') {
    state.stats.shards += 1;
    state.stats.score += TUNING.shardScore;
    setMessage(state, 'Echo shard +' + TUNING.shardScore + ' — dead ends pay the curious.');
    queueSound(state, 'shard');
  } else if (item.type === 'ink') {
    state.tools.flare += 1;
    state.tools.chalk += 3;
    setMessage(state, 'Ink pot — +1 flare, +3 chalk for the map.');
    queueSound(state, 'flask');
  }
}

function springTrap(state) {
  state.stats.trapsHit += 1;
  state.oil = clamp(state.oil - TUNING.trapOilCost, 0, 100);
  state.stats.score = Math.max(0, state.stats.score - TUNING.trapScoreCost);
  setMessage(state, 'Spike trap! -' + TUNING.trapOilCost + '% oil, -' + TUNING.trapScoreCost + ' score.');
  queueSound(state, 'trap');
  state.trapFlashUntil = state.animTime + 0.35;
}

// Per-frame movement update: advance the glide, then feed the next queued
// click-step or held key so motion stays continuous.
export function updateMovement(state, deltaSeconds) {
  const player = state.player;
  if (player.moveProgress < 1) {
    player.moveProgress = clamp(player.moveProgress + deltaSeconds / TUNING.stepSeconds, 0, 1);
    const eased = easeInOut(player.moveProgress);
    player.renderX = player.fromX + (player.x - player.fromX) * eased;
    player.renderY = player.fromY + (player.y - player.fromY) * eased;
    player.bobPhase += deltaSeconds * 14;
    if (player.moveProgress >= 1) {
      player.renderX = player.x;
      player.renderY = player.y;
      arriveOnTile(state);
    }
    return;
  }
  if (state.screen !== SCREEN.PLAYING) return;
  if (state.clickPath.length > 0) {
    const next = state.clickPath[0];
    const dx = next.x - player.x;
    const dy = next.y - player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1 && tryStep(state, dx, dy)) {
      state.clickPath.shift();
    } else {
      state.clickPath = [];
    }
    return;
  }
  if (state.heldDirection) {
    tryStep(state, state.heldDirection.dx, state.heldDirection.dy);
  }
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Direction from the player to the exit, for the compass pulse arrow.
export function compassBearing(state) {
  const dx = state.maze.exit.x - state.player.x;
  const dy = state.maze.exit.y - state.player.y;
  const angle = Math.atan2(dy, dx);
  const names = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const index = Math.round(((angle * 180) / Math.PI + 360) / 45) % 8;
  return { angle, name: names[index], distance: Math.round(Math.hypot(dx, dy)) };
}
