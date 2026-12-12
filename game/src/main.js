// Lantern Cartographer — entry point. Wires input, the frame loop and the
// renderers together. Query parameters: ?seed=N reseeds every chamber, and
// ?shot=1..4 stages the deterministic screenshot states (real game states
// with the clock frozen) used for the entry's cover and gallery.

import { STAGE, TUNING, clamp } from './config.js';
import { CHAMBERS } from './chambers.js';
import {
  SCREEN, createGame, loadChamber, setupShotState, setMessage, failChamber,
} from './game-state.js';
import { tryStep, walkToTile, updateMovement } from './player-movement.js';
import { useChalk, useFlare, useRecallRope, useCompass } from './tools.js';
import { ensureAudio, playCues } from './sound-synth.js';
import { drawMaze, tileAtPixel } from './render-maze.js';
import { drawMinimap } from './render-minimap.js';
import { drawBackdrop, drawTitleBar, drawPanel, drawOverlay, toolButtonRects } from './hud.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
document.body.classList.add('playing');

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const state = createGame(Number.isFinite(seedParam) && seedParam > 0 ? seedParam : TUNING.baseSeed);
const shotParam = Number(params.get('shot'));
if (shotParam >= 1 && shotParam <= 4) setupShotState(state, shotParam);

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
};

function advanceScreen() {
  if (state.screen === SCREEN.START) {
    state.screen = SCREEN.PLAYING;
    setMessage(state, state.chamber.subtitle + ' Find the brass key.');
  } else if (state.screen === SCREEN.COMPLETE) {
    loadChamber(state, Math.min(CHAMBERS.length - 1, state.chamberIndex + 1));
    state.screen = SCREEN.PLAYING;
  } else if (state.screen === SCREEN.VICTORY) {
    loadChamber(state, 0, true);
    state.screen = SCREEN.PLAYING;
  } else if (state.screen === SCREEN.FAILED) {
    loadChamber(state, state.chamberIndex);
    state.screen = SCREEN.PLAYING;
    setMessage(state, 'Relit. The map remembers nothing — walk smarter.');
  } else if (state.screen === SCREEN.PAUSED || state.screen === SCREEN.HELP) {
    state.screen = SCREEN.PLAYING;
  }
}

function restartChamber() {
  const wasStart = state.screen === SCREEN.START;
  loadChamber(state, state.chamberIndex, wasStart);
  state.screen = wasStart ? SCREEN.START : SCREEN.PLAYING;
  setMessage(state, 'Chamber reset — same seed, same stone, wiser cartographer.');
}

window.addEventListener('keydown', (event) => {
  ensureAudio();
  const direction = KEY_DIRECTIONS[event.code];
  if (direction || event.code === 'Space') event.preventDefault();
  if (event.repeat && !direction) return;

  if (event.code === 'Enter' || event.code === 'NumpadEnter') {
    if (state.screen !== SCREEN.PLAYING) advanceScreen();
    return;
  }
  if (event.code === 'KeyM') {
    state.muted = !state.muted;
    setMessage(state, state.muted ? 'Sound muted.' : 'Sound on.');
    return;
  }
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.screen === SCREEN.PLAYING) state.screen = SCREEN.PAUSED;
    else if (state.screen === SCREEN.PAUSED) state.screen = SCREEN.PLAYING;
    return;
  }
  if (event.code === 'KeyH') {
    if (state.screen === SCREEN.PLAYING || state.screen === SCREEN.PAUSED) state.screen = SCREEN.HELP;
    else if (state.screen === SCREEN.HELP) state.screen = SCREEN.PLAYING;
    return;
  }
  if (event.code === 'KeyR' && event.shiftKey) {
    restartChamber();
    return;
  }
  if (state.screen !== SCREEN.PLAYING) return;

  if (direction) {
    state.heldDirection = direction;
    state.clickPath = [];
    tryStep(state, direction.dx, direction.dy);
  } else if (event.code === 'KeyC') useChalk(state);
  else if (event.code === 'KeyF') useFlare(state);
  else if (event.code === 'KeyR') useRecallRope(state);
  else if (event.code === 'Space') useCompass(state);
});

window.addEventListener('keyup', (event) => {
  const direction = KEY_DIRECTIONS[event.code];
  if (direction && state.heldDirection
    && state.heldDirection.dx === direction.dx
    && state.heldDirection.dy === direction.dy) {
    state.heldDirection = null;
  }
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (STAGE.width / rect.width);
  const y = (event.clientY - rect.top) * (STAGE.height / rect.height);

  for (const button of toolButtonRects()) {
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
      if (button.id === 'chalk') useChalk(state);
      else if (button.id === 'flare') useFlare(state);
      else if (button.id === 'rope') useRecallRope(state);
      else if (button.id === 'compass') useCompass(state);
      return;
    }
  }
  if (state.screen !== SCREEN.PLAYING) {
    advanceScreen();
    return;
  }
  const tile = tileAtPixel(state, x, y);
  if (tile) {
    state.heldDirection = null;
    walkToTile(state, tile.x, tile.y);
  }
});

function update(deltaSeconds) {
  if (state.shotMode) return; // screenshot states are frozen renders
  state.animTime += deltaSeconds;
  if (state.screen === SCREEN.PLAYING) {
    state.stats.seconds += deltaSeconds;
    state.oil = clamp(state.oil - TUNING.oilPerSecond * deltaSeconds, 0, 100);
    if (state.oil <= 0) {
      failChamber(state, 'The lantern drank its last drop of oil.');
    }
  }
  updateMovement(state, deltaSeconds);
  playCues(state);
}

function render() {
  drawBackdrop(ctx, state);
  drawTitleBar(ctx, state);
  drawMaze(ctx, state);
  drawPanel(ctx, state);
  drawMinimap(ctx, state);
  drawOverlay(ctx, state);
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const delta = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  update(delta);
  render();
  window.requestAnimationFrame(frame);
}
render();
window.requestAnimationFrame(frame);
