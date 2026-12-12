// Title bar, right-hand HUD panel and the overlay screens (start, pause,
// help, chamber complete, victory, lantern failed). Numbers are big and
// high-contrast on purpose: the run must read clearly at thumbnail size.

import {
  STAGE, TITLE_BAR, MAZE_VIEW, PANEL, INK, FONT_DISPLAY, FONT_UI,
  formatClock, formatScore, clamp,
} from './config.js';
import { CHAMBERS } from './chambers.js';
import { SCREEN, objectiveText } from './game-state.js';
import { TOOL_DEFS } from './tools.js';
import { roundedRect, drawStar } from './render-maze.js';

export function drawTitleBar(ctx, state) {
  ctx.save();
  roundedRect(ctx, TITLE_BAR.x, TITLE_BAR.y, TITLE_BAR.width, TITLE_BAR.height, 14);
  const gradient = ctx.createLinearGradient(TITLE_BAR.x, 0, TITLE_BAR.x + TITLE_BAR.width, 0);
  gradient.addColorStop(0, '#14213a');
  gradient.addColorStop(0.55, '#101827');
  gradient.addColorStop(1, '#0d2b2e');
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = INK.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawLanternIcon(ctx, TITLE_BAR.x + 34, TITLE_BAR.y + TITLE_BAR.height / 2, 17);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK.parchment;
  ctx.font = 'bold 34px ' + FONT_DISPLAY;
  ctx.fillText('LANTERN CARTOGRAPHER', TITLE_BAR.x + 62, TITLE_BAR.y + 26);
  ctx.fillStyle = INK.parchmentDim;
  ctx.font = '600 15px ' + FONT_UI;
  ctx.fillText('Six maze chambers. One lantern. Map every corridor before the oil dies.', TITLE_BAR.x + 64, TITLE_BAR.y + 50);

  // Chamber progress pips and the running total.
  const pipY = TITLE_BAR.y + 24;
  let pipX = TITLE_BAR.x + TITLE_BAR.width - 330;
  ctx.font = 'bold 13px ' + FONT_UI;
  ctx.fillStyle = INK.parchmentDim;
  ctx.fillText('CHAMBERS', pipX, pipY);
  pipX += 86;
  for (let i = 0; i < CHAMBERS.length; i += 1) {
    ctx.beginPath();
    ctx.arc(pipX + i * 26, pipY, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < state.chamberIndex ? INK.teal : i === state.chamberIndex ? INK.gold : '#2a3852';
    ctx.fill();
    ctx.fillStyle = i <= state.chamberIndex ? '#101827' : INK.parchmentDim;
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px ' + FONT_UI;
    ctx.fillText(String(i + 1), pipX + i * 26, pipY + 0.5);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = INK.gold;
  ctx.font = 'bold 19px ' + FONT_UI;
  ctx.textAlign = 'right';
  ctx.fillText('TOTAL ' + formatScore(state.totals.score + (state.screen === SCREEN.PLAYING ? state.stats.score : 0)), TITLE_BAR.x + TITLE_BAR.width - 18, TITLE_BAR.y + 50);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawLanternIcon(ctx, cx, cy, size) {
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 1.9);
  glow.addColorStop(0, 'rgba(255,176,72,0.55)');
  glow.addColorStop(1, 'rgba(255,176,72,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = 2.2;
  roundedRect(ctx, cx - size * 0.55, cy - size * 0.8, size * 1.1, size * 1.6, 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.55, cy - size * 0.35);
  ctx.lineTo(cx + size * 0.55, cy - size * 0.35);
  ctx.moveTo(cx - size * 0.55, cy + size * 0.35);
  ctx.lineTo(cx + size * 0.55, cy + size * 0.35);
  ctx.stroke();
  const flame = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.5);
  flame.addColorStop(0, '#fff3c4');
  flame.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.34, size * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const STAT_BOXES = [
  { label: 'LEVEL', value: (s) => (s.chamberIndex + 1) + ' / 6', sub: (s) => s.chamber.name },
  { label: 'TIME', value: (s) => formatClock(s.stats.seconds), sub: (s) => 'par ' + formatClock(s.chamber.parSeconds) },
  { label: 'STEPS', value: (s) => String(s.stats.steps), sub: (s) => 'par ' + s.chamber.parSteps },
  { label: 'SCORE', value: (s) => formatScore(s.stats.score), sub: (s) => '★ ' + s.totals.stars + '  ◆ ' + s.stats.shards + ' shards' },
];

export function toolButtonRects() {
  const rects = [];
  const startY = 588;
  TOOL_DEFS.forEach((tool, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    rects.push({
      id: tool.id,
      x: PANEL.x + 8 + col * 188,
      y: startY + row * 48,
      width: 180,
      height: 42,
    });
  });
  return rects;
}

export function drawPanel(ctx, state) {
  ctx.save();
  roundedRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
  ctx.fillStyle = INK.panel;
  ctx.fill();
  ctx.strokeStyle = INK.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textBaseline = 'middle';

  // Stat grid: level / time / steps / score.
  STAT_BOXES.forEach((box, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = PANEL.x + 12 + col * 184;
    const y = 390 + row * 58;
    roundedRect(ctx, x, y, 176, 52, 10);
    ctx.fillStyle = '#16223a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,120,165,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = INK.parchmentDim;
    ctx.font = 'bold 12.5px ' + FONT_UI;
    ctx.fillText(box.label, x + 12, y + 14);
    ctx.fillStyle = index === 3 ? INK.gold : INK.parchment;
    ctx.font = 'bold 25px ' + FONT_UI;
    ctx.fillText(box.value(state), x + 12, y + 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = INK.parchmentDim;
    ctx.font = '600 12px ' + FONT_UI;
    ctx.fillText(box.sub(state), x + 164, y + 15);
    ctx.textAlign = 'left';
  });

  drawOilBar(ctx, state);
  drawKeysRow(ctx, state);
  drawTools(ctx, state);
  drawObjective(ctx, state);
  drawControlsFooter(ctx, state);
  ctx.restore();
}

function drawOilBar(ctx, state) {
  const x = PANEL.x + 12;
  const y = 512;
  const width = PANEL.width - 24;
  ctx.fillStyle = INK.parchmentDim;
  ctx.font = 'bold 13px ' + FONT_UI;
  ctx.fillText('LANTERN OIL', x, y + 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = state.oil <= 22 ? INK.danger : INK.amber;
  ctx.font = 'bold 19px ' + FONT_UI;
  ctx.fillText(Math.round(state.oil) + '%', x + width, y + 8);
  ctx.textAlign = 'left';
  roundedRect(ctx, x, y + 20, width, 17, 8);
  ctx.fillStyle = '#0a101d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,196,81,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const fillWidth = Math.max(0, (width - 4) * clamp(state.oil, 0, 100) / 100);
  if (fillWidth > 4) {
    const gradient = ctx.createLinearGradient(x, 0, x + width, 0);
    gradient.addColorStop(0, state.oil <= 22 ? '#e11d48' : '#d97706');
    gradient.addColorStop(1, state.oil <= 22 ? '#fb7185' : '#fbbf24');
    ctx.fillStyle = gradient;
    roundedRect(ctx, x + 2, y + 22, fillWidth, 13, 6);
    ctx.fill();
  }
  if (state.oil <= 22 && state.screen === SCREEN.PLAYING) {
    ctx.fillStyle = INK.danger;
    ctx.font = 'bold 12.5px ' + FONT_UI;
    ctx.fillText('LIGHT SHRINKING — find a teal flask!', x, y + 48);
  }
}

function drawKeysRow(ctx, state) {
  const y = 560;
  ctx.font = 'bold 16px ' + FONT_UI;
  ctx.fillStyle = INK.parchment;
  ctx.fillText('🔑 KEYS  × ' + state.keys, PANEL.x + 12, y);
  ctx.fillStyle = '#c084fc';
  ctx.fillText('◆ SHARDS  × ' + state.stats.shards, PANEL.x + 140, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = state.maze.gateOpen ? INK.tealBright : state.chamber.gateColor;
  ctx.font = 'bold 14.5px ' + FONT_UI;
  ctx.fillText(
    state.maze.gateOpen ? '🔓 ' + state.chamber.gateName + ' open' : '🔒 ' + state.chamber.gateName,
    PANEL.x + PANEL.width - 12,
    y,
  );
  ctx.textAlign = 'left';
}

function drawTools(ctx, state) {
  ctx.fillStyle = INK.parchmentDim;
  ctx.font = 'bold 12.5px ' + FONT_UI;
  ctx.fillText('TOOLS — click or press the hotkey', PANEL.x + 12, 580);
  const rects = toolButtonRects();
  TOOL_DEFS.forEach((tool, index) => {
    const rect = rects[index];
    const count = tool.id === 'compass' ? null : state.tools[tool.id];
    const empty = count !== null && count <= 0;
    roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 9);
    ctx.fillStyle = empty ? '#101623' : '#1a2947';
    ctx.fill();
    ctx.strokeStyle = empty ? 'rgba(90,120,165,0.25)' : 'rgba(245,196,81,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = empty ? '#5b6b85' : INK.gold;
    ctx.font = 'bold 13px ' + FONT_UI;
    ctx.fillText('[' + tool.hotkey + ']', rect.x + 10, rect.y + 14);
    ctx.fillStyle = empty ? '#5b6b85' : INK.parchment;
    ctx.font = 'bold 15.5px ' + FONT_UI;
    ctx.fillText(tool.label, rect.x + 10, rect.y + 31);
    ctx.textAlign = 'right';
    ctx.fillStyle = empty ? '#5b6b85' : INK.tealBright;
    ctx.font = 'bold 16px ' + FONT_UI;
    ctx.fillText(count === null ? '−3% oil' : '× ' + count, rect.x + rect.width - 10, rect.y + 14);
    ctx.textAlign = 'left';
  });
}

function drawObjective(ctx, state) {
  const x = PANEL.x + 12;
  const y = 690;
  const width = PANEL.width - 24;
  roundedRect(ctx, x, y, width, 50, 10);
  ctx.fillStyle = 'rgba(8,63,58,0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45,212,191,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = INK.tealBright;
  ctx.font = 'bold 12px ' + FONT_UI;
  ctx.fillText('OBJECTIVE', x + 12, y + 13);
  ctx.fillStyle = INK.parchment;
  ctx.font = '600 14.5px ' + FONT_UI;
  wrapText(ctx, objectiveText(state), x + 12, y + 29, width - 24, 16, 2);
}

function drawControlsFooter(ctx, state) {
  const y = 756;
  ctx.fillStyle = INK.parchmentDim;
  ctx.font = '600 13px ' + FONT_UI;
  ctx.fillText('WASD / arrow keys walk · click corridor to pathfind', PANEL.x + 12, y);
  ctx.fillText('P pause · H help · M ' + (state.muted ? 'unmute' : 'mute') + ' · Shift+R restart', PANEL.x + 12, y + 19);
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
      if (lines >= maxLines) return lines;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
  return lines + 1;
}

// --- Overlays --------------------------------------------------------------

export function drawOverlay(ctx, state) {
  if (state.screen === SCREEN.PLAYING) return;
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,16,0.62)';
  ctx.fillRect(MAZE_VIEW.x, MAZE_VIEW.y, MAZE_VIEW.width, MAZE_VIEW.height);
  const width = 600;
  const height = state.screen === SCREEN.HELP ? 560 : 500;
  const x = MAZE_VIEW.x + (MAZE_VIEW.width - width) / 2;
  const y = MAZE_VIEW.y + (MAZE_VIEW.height - height) / 2;
  roundedRect(ctx, x, y, width, height, 18);
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  gradient.addColorStop(0, '#16223a');
  gradient.addColorStop(1, '#0d1626');
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  if (state.screen === SCREEN.START) drawStartOverlay(ctx, state, x, y, width);
  else if (state.screen === SCREEN.PAUSED) drawPausedOverlay(ctx, x, y, width);
  else if (state.screen === SCREEN.HELP) drawHelpOverlay(ctx, x, y, width);
  else if (state.screen === SCREEN.COMPLETE) drawCompleteOverlay(ctx, state, x, y, width, false);
  else if (state.screen === SCREEN.VICTORY) drawCompleteOverlay(ctx, state, x, y, width, true);
  else if (state.screen === SCREEN.FAILED) drawFailedOverlay(ctx, state, x, y, width);
  ctx.restore();
}

function overlayTitle(ctx, x, y, width, title, subtitle, color = INK.parchment) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 42px ' + FONT_DISPLAY;
  ctx.fillText(title, x + width / 2, y + 52);
  if (subtitle) {
    ctx.fillStyle = INK.parchmentDim;
    ctx.font = 'italic 600 17px ' + FONT_DISPLAY;
    ctx.fillText(subtitle, x + width / 2, y + 88);
  }
  ctx.textAlign = 'left';
}

function promptButton(ctx, x, y, width, text) {
  const buttonW = 380;
  const buttonX = x + (width - buttonW) / 2;
  roundedRect(ctx, buttonX, y, buttonW, 52, 12);
  ctx.fillStyle = '#0f766e';
  ctx.fill();
  ctx.strokeStyle = INK.tealBright;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 20px ' + FONT_UI;
  ctx.textAlign = 'center';
  ctx.fillText(text, x + width / 2, y + 27);
  ctx.textAlign = 'left';
}

function drawStartOverlay(ctx, state, x, y, width) {
  drawLanternIcon(ctx, x + width / 2, y + 58, 26);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.parchment;
  ctx.font = 'bold 44px ' + FONT_DISPLAY;
  ctx.fillText('Lantern Cartographer', x + width / 2, y + 122);
  ctx.fillStyle = INK.gold;
  ctx.font = 'italic 600 18px ' + FONT_DISPLAY;
  ctx.fillText('Map six maze chambers before the oil runs out.', x + width / 2, y + 152);
  ctx.textAlign = 'left';
  const lines = [
    ['★', 'Your map fills in as the lantern explores — trust it.'],
    ['🔑', 'Find the brass key; a locked gate guards every exit.'],
    ['●', 'Steps and time burn oil. Teal flasks refill the light.'],
    ['⚠', 'Spike traps cost oil and score. Dead ends hide shards.'],
    ['◎', 'Chalk, flares, recall rope and compass bend your route.'],
  ];
  ctx.font = '600 18px ' + FONT_UI;
  lines.forEach((line, index) => {
    const lineY = y + 196 + index * 36;
    ctx.fillText(line[0], x + 66, lineY);
    ctx.fillStyle = INK.parchment;
    ctx.fillText(line[1], x + 104, lineY);
  });
  ctx.fillStyle = INK.parchmentDim;
  ctx.font = '600 15.5px ' + FONT_UI;
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows or click a corridor · C chalk · F flare · R recall · Space compass', x + width / 2, y + 392);
  ctx.textAlign = 'left';
  promptButton(ctx, x, y + 416, width, '▶  Press ENTER to light the lantern');
  void state;
}

function drawPausedOverlay(ctx, x, y, width) {
  overlayTitle(ctx, x, y + 60, width, 'Paused', 'The lantern waits, patient as stone.');
  ctx.fillStyle = INK.parchment;
  ctx.font = '600 19px ' + FONT_UI;
  ctx.textAlign = 'center';
  ctx.fillText('P or Enter — resume      H — help', x + width / 2, y + 240);
  ctx.fillText('Shift+R — restart chamber', x + width / 2, y + 282);
  ctx.textAlign = 'left';
  promptButton(ctx, x, y + 360, width, '▶  Resume the descent');
}

function drawHelpOverlay(ctx, x, y, width) {
  overlayTitle(ctx, x, y, width, 'How to map', 'Every tool exists because a wrong turn once hurt.');
  const rows = [
    ['WASD / arrows', 'Walk. Each step burns a little oil.'],
    ['Mouse click', 'Pathfind to a corridor — routes avoid spikes.'],
    ['C — Chalk', 'Mark a tile and set your recall point.'],
    ['F — Flare', 'Ink a wide circle of map around you.'],
    ['R — Recall rope', 'Slide back to your chalk mark (limited).'],
    ['Space — Compass', 'Arrow to the exit for 4s, costs 3% oil.'],
    ['🔑 / 🔒', 'Key opens the coloured gate guarding the exit.'],
    ['🛢 / ◆ / 🖋', 'Oil flask / echo shard (+150) / ink restock.'],
    ['P · H · M', 'Pause · help · mute. Shift+R restarts.'],
  ];
  rows.forEach((row, index) => {
    const rowY = y + 140 + index * 40;
    ctx.fillStyle = INK.gold;
    ctx.font = 'bold 17px ' + FONT_UI;
    ctx.fillText(row[0], x + 52, rowY);
    ctx.fillStyle = INK.parchment;
    ctx.font = '600 16.5px ' + FONT_UI;
    ctx.fillText(row[1], x + 238, rowY);
  });
  promptButton(ctx, x, y + 492, width, '▶  Back to the maze (H)');
}

function statLine(ctx, x, y, width, label, value, color = INK.parchment) {
  ctx.fillStyle = INK.parchmentDim;
  ctx.font = '600 18px ' + FONT_UI;
  ctx.fillText(label, x + 90, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = color;
  ctx.font = 'bold 20px ' + FONT_UI;
  ctx.fillText(value, x + width - 90, y);
  ctx.textAlign = 'left';
}

function drawCompleteOverlay(ctx, state, x, y, width, isVictory) {
  const result = state.lastResult || {};
  overlayTitle(
    ctx, x, y, width,
    isVictory ? '🏆 Atlas Complete!' : 'Chamber Mapped!',
    isVictory
      ? 'All six chambers inked. The Crown of Echoes is yours.'
      : result.chamberName + ' — the map holds, the lantern lives.',
    isVictory ? INK.gold : INK.tealBright,
  );
  // Stars.
  const stars = isVictory ? 3 : (result.stars || 1);
  for (let i = 0; i < 3; i += 1) {
    drawStar(ctx, x + width / 2 + (i - 1) * 64, y + 140, 26, i < stars ? INK.gold : '#33415c');
  }
  if (isVictory) {
    ctx.fillStyle = INK.parchmentDim;
    ctx.font = '600 16px ' + FONT_UI;
    ctx.textAlign = 'center';
    ctx.fillText('★ ' + state.totals.stars + ' of 18 stars across the descent', x + width / 2, y + 182);
    ctx.textAlign = 'left';
    statLine(ctx, x, y + 222, width, 'Total time', formatClock(state.totals.seconds));
    statLine(ctx, x, y + 258, width, 'Total steps', String(state.totals.steps));
    statLine(ctx, x, y + 294, width, 'Echo shards', '◆ ' + state.totals.shards, '#c084fc');
    statLine(ctx, x, y + 330, width, 'Final chamber map', result.mapped + '% inked', INK.tealBright);
    statLine(ctx, x, y + 372, width, 'TOTAL SCORE', formatScore(state.totals.score), INK.gold);
    promptButton(ctx, x, y + 416, width, '▶  Press ENTER to map again');
  } else {
    statLine(ctx, x, y + 200, width, 'Time  (par ' + formatClock(state.chamber.parSeconds) + ')', formatClock(result.seconds));
    statLine(ctx, x, y + 236, width, 'Steps  (par ' + state.chamber.parSteps + ')', String(result.steps));
    statLine(ctx, x, y + 272, width, 'Map inked', result.mapped + '%', INK.tealBright);
    statLine(ctx, x, y + 308, width, 'Bonuses (time+oil+map)', '+' + formatScore((result.timeBonus || 0) + (result.oilBonus || 0) + (result.mapBonus || 0)));
    statLine(ctx, x, y + 350, width, 'Chamber score', formatScore(result.score), INK.gold);
    const next = CHAMBERS[state.chamberIndex + 1];
    promptButton(ctx, x, y + 400, width, '▶  ENTER — next: ' + (next ? next.name : ''));
  }
}

function drawFailedOverlay(ctx, state, x, y, width) {
  const result = state.lastResult || {};
  overlayTitle(ctx, x, y + 40, width, 'The Light Died', result.reason || 'Darkness, then quiet.', INK.danger);
  statLine(ctx, x, y + 230, width, 'Chamber', result.chamberName || state.chamber.name);
  statLine(ctx, x, y + 268, width, 'Map inked before dark', (result.mapped || 0) + '%', INK.tealBright);
  statLine(ctx, x, y + 306, width, 'Steps walked', String(result.steps || 0));
  ctx.fillStyle = INK.parchmentDim;
  ctx.font = '600 16.5px ' + FONT_UI;
  ctx.textAlign = 'center';
  ctx.fillText('Tip: flasks hide in dead ends; the compass is cheaper than wandering.', x + width / 2, y + 356);
  ctx.textAlign = 'left';
  promptButton(ctx, x, y + 396, width, '▶  Press ENTER to relight and retry');
}

export function drawBackdrop(ctx, state) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const glow = ctx.createRadialGradient(430, 380, 60, 430, 380, 640);
  glow.addColorStop(0, state.chamber.palette.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
}
