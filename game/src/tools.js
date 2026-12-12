// The cartographer's tools. Each one changes how a route is planned, not
// just the score: chalk anchors a recall point, a flare buys map knowledge,
// the rope undoes a wrong branch, and the compass trades oil for direction.

import { TUNING, tileKey, clamp } from './config.js';
import { SCREEN, revealAround, setMessage, queueSound } from './game-state.js';
import { compassBearing } from './player-movement.js';

function requirePlaying(state) {
  return state.screen === SCREEN.PLAYING;
}

// C — chalk mark: leave a bright cross and move the recall checkpoint here.
export function useChalk(state) {
  if (!requirePlaying(state)) return;
  const key = tileKey(state.player.x, state.player.y);
  if (state.chalkMarks.has(key)) {
    setMessage(state, 'Already chalked — this is your recall point.');
    return;
  }
  if (state.tools.chalk <= 0) {
    setMessage(state, 'Out of chalk. Ink pots restock it.');
    queueSound(state, 'locked');
    return;
  }
  state.tools.chalk -= 1;
  state.chalkMarks.add(key);
  state.checkpoint = { x: state.player.x, y: state.player.y };
  setMessage(state, 'Chalk mark set — press R to recall here. ' + state.tools.chalk + ' chalk left.');
  queueSound(state, 'chalk');
}

// F — flare: burn one to ink a wide circle of the map around you.
export function useFlare(state) {
  if (!requirePlaying(state)) return;
  if (state.tools.flare <= 0) {
    setMessage(state, 'No flares left. Ink pots restock them.');
    queueSound(state, 'locked');
    return;
  }
  state.tools.flare -= 1;
  const before = state.exploredPercent;
  revealAround(state, state.player.x, state.player.y, TUNING.flareRadius);
  state.flareFlashUntil = state.animTime + 0.6;
  setMessage(
    state,
    'Flare away — map ' + before + '% → ' + state.exploredPercent + '% inked.',
  );
  queueSound(state, 'flare');
}

// R — recall rope: slide back along your own trail to the chalk checkpoint,
// spending one rope. The steps still count; the oil already burned is gone.
export function useRecallRope(state) {
  if (!requirePlaying(state)) return;
  const target = state.checkpoint;
  if (target.x === state.player.x && target.y === state.player.y) {
    setMessage(state, 'You are standing on your chalk mark already.');
    return;
  }
  if (state.tools.rope <= 0) {
    setMessage(state, 'No recall rope left — walk it back the honest way.');
    queueSound(state, 'locked');
    return;
  }
  state.tools.rope -= 1;
  state.clickPath = [];
  state.player.x = target.x;
  state.player.y = target.y;
  state.player.renderX = target.x;
  state.player.renderY = target.y;
  state.player.fromX = target.x;
  state.player.fromY = target.y;
  state.player.moveProgress = 1;
  state.trail.push(tileKey(target.x, target.y));
  revealAround(state, target.x, target.y, 3.4);
  setMessage(state, 'Recall rope — back at your chalk mark. ' + state.tools.rope + ' rope left.');
  queueSound(state, 'rope');
}

// Space — compass pulse: a brief arrow toward the exit, paid for in oil.
export function useCompass(state) {
  if (!requirePlaying(state)) return;
  if (state.oil <= TUNING.compassOilCost + 1) {
    setMessage(state, 'Too little oil to spare for the compass.');
    queueSound(state, 'locked');
    return;
  }
  state.oil = clamp(state.oil - TUNING.compassOilCost, 0, 100);
  state.compassUntil = state.animTime + TUNING.compassSeconds;
  const bearing = compassBearing(state);
  setMessage(
    state,
    'Compass pulse — exit ' + bearing.name + ', about ' + bearing.distance + ' tiles. (-'
      + TUNING.compassOilCost + '% oil)',
  );
  queueSound(state, 'compass');
}

export const TOOL_DEFS = [
  { id: 'chalk', hotkey: 'C', label: 'Chalk mark', hint: 'set recall point' },
  { id: 'flare', hotkey: 'F', label: 'Flare', hint: 'ink the map around you' },
  { id: 'rope', hotkey: 'R', label: 'Recall rope', hint: 'return to chalk' },
  { id: 'compass', hotkey: 'SPACE', label: 'Compass pulse', hint: 'arrow to exit, -3% oil' },
];
