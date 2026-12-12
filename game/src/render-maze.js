// Main maze rendering. Three light levels tell the mapping story at a
// glance: unexplored stone is a dark silhouette, explored corridors keep
// their chamber colours under a dusk wash, and the lantern's live radius
// burns warm and bright. The exit breaks the rule on purpose — its teal
// beacon and EXIT sign glow through the fog so the goal is always findable.

import { MAZE_VIEW, INK, FONT_DISPLAY, FONT_UI, tileKey, tileHash, clamp } from './config.js';
import { TILE_WALL } from './maze-generator.js';
import { visibleTiles, lanternRadius } from './game-state.js';
import { compassBearing } from './player-movement.js';

const HEADER_H = 36;
const MESSAGE_H = 38;

export function mazeGeometry(state) {
  const { width, height } = state.maze;
  const availW = MAZE_VIEW.width - 20;
  const availH = MAZE_VIEW.height - HEADER_H - MESSAGE_H - 16;
  const tile = Math.floor(Math.min(availW / width, availH / height));
  const mazeW = tile * width;
  const mazeH = tile * height;
  return {
    tile,
    originX: MAZE_VIEW.x + Math.round((MAZE_VIEW.width - mazeW) / 2),
    originY: MAZE_VIEW.y + HEADER_H + Math.round((availH - mazeH) / 2) + 6,
    mazeW,
    mazeH,
  };
}

export function tileAtPixel(state, pixelX, pixelY) {
  const geo = mazeGeometry(state);
  const x = Math.floor((pixelX - geo.originX) / geo.tile);
  const y = Math.floor((pixelY - geo.originY) / geo.tile);
  if (x < 0 || y < 0 || x >= state.maze.width || y >= state.maze.height) return null;
  return { x, y };
}

export function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export function drawMaze(ctx, state) {
  const geo = mazeGeometry(state);
  const palette = state.chamber.palette;
  ctx.save();
  roundedRect(ctx, MAZE_VIEW.x, MAZE_VIEW.y, MAZE_VIEW.width, MAZE_VIEW.height, 14);
  ctx.fillStyle = '#0b1220';
  ctx.fill();
  ctx.strokeStyle = INK.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();

  drawChamberHeader(ctx, state);
  drawTiles(ctx, state, geo);
  drawTrail(ctx, state, geo);
  drawFeatures(ctx, state, geo);
  drawExitBeacon(ctx, state, geo);
  drawClickPath(ctx, state, geo);
  drawPlayer(ctx, state, geo);
  drawLanternLight(ctx, state, geo);
  if (state.animTime < state.compassUntil) drawCompassArrow(ctx, state, geo);
  drawFlashes(ctx, state, geo);
  drawMessageBar(ctx, state);
  ctx.restore();

  // Frame line in the chamber accent so each level reads as its own place.
  ctx.save();
  roundedRect(ctx, MAZE_VIEW.x, MAZE_VIEW.y, MAZE_VIEW.width, MAZE_VIEW.height, 14);
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawChamberHeader(ctx, state) {
  const palette = state.chamber.palette;
  ctx.fillStyle = 'rgba(16,24,39,0.92)';
  ctx.fillRect(MAZE_VIEW.x, MAZE_VIEW.y, MAZE_VIEW.width, HEADER_H);
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 15px ' + FONT_UI;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHAMBER ' + (state.chamberIndex + 1) + ' / 6', MAZE_VIEW.x + 16, MAZE_VIEW.y + HEADER_H / 2 + 1);
  ctx.fillStyle = INK.parchment;
  ctx.font = 'bold 21px ' + FONT_DISPLAY;
  ctx.fillText(state.chamber.name, MAZE_VIEW.x + 160, MAZE_VIEW.y + HEADER_H / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK.tealBright;
  ctx.font = 'bold 16px ' + FONT_UI;
  ctx.fillText('MAP ' + state.exploredPercent + '% INKED', MAZE_VIEW.x + MAZE_VIEW.width - 16, MAZE_VIEW.y + HEADER_H / 2 + 1);
  ctx.textAlign = 'left';
}

function drawTiles(ctx, state, geo) {
  const { grid, width, height } = state.maze;
  const palette = state.chamber.palette;
  const visible = visibleTiles(state);
  const radius = lanternRadius(state);
  const px = state.player.renderX;
  const py = state.player.renderY;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const key = tileKey(x, y);
      const explored = state.explored.has(key);
      const isVisible = visible.has(key);
      const left = geo.originX + x * geo.tile;
      const top = geo.originY + y * geo.tile;
      if (grid[y][x] === TILE_WALL) {
        drawWallTile(ctx, state, x, y, left, top, geo.tile, explored);
      } else {
        drawFloorTile(ctx, state, x, y, left, top, geo.tile, explored);
      }
      // Light falloff: bright inside the lantern, dusk on remembered tiles.
      if (isVisible) {
        const distance = Math.hypot(x - px, y - py);
        const shade = clamp((distance / radius) * 0.42, 0, 0.42);
        ctx.fillStyle = 'rgba(5,8,18,' + shade.toFixed(3) + ')';
        ctx.fillRect(left, top, geo.tile, geo.tile);
      } else if (explored) {
        ctx.fillStyle = 'rgba(5,9,20,0.30)';
        ctx.fillRect(left, top, geo.tile, geo.tile);
      }
      void palette;
    }
  }
}

function drawFloorTile(ctx, state, x, y, left, top, tile, explored) {
  const palette = state.chamber.palette;
  if (!explored) {
    ctx.fillStyle = (x + y) % 2 === 0 ? '#0d1626' : '#0b1322';
    ctx.fillRect(left, top, tile, tile);
    ctx.strokeStyle = 'rgba(90,120,165,0.10)';
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, tile - 1, tile - 1);
    return;
  }
  ctx.fillStyle = (x + y) % 2 === 0 ? palette.floorA : palette.floorB;
  ctx.fillRect(left, top, tile, tile);
  ctx.strokeStyle = palette.floorLine;
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 0.5, top + 0.5, tile - 1, tile - 1);
  // Stone speckle and the odd accent glint, fixed per tile.
  const h1 = tileHash(x, y, 1);
  const h2 = tileHash(x, y, 2);
  ctx.fillStyle = palette.speckle;
  ctx.globalAlpha = 0.16 + h1 * 0.14;
  ctx.beginPath();
  ctx.arc(left + tile * (0.2 + h1 * 0.6), top + tile * (0.2 + h2 * 0.6), Math.max(1.2, tile * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (h2 > 0.82) {
    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(1, tile * 0.04);
    ctx.beginPath();
    ctx.moveTo(left + tile * 0.15, top + tile * 0.8);
    ctx.lineTo(left + tile * 0.45, top + tile * 0.5);
    ctx.lineTo(left + tile * 0.8, top + tile * 0.62);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawWallTile(ctx, state, x, y, left, top, tile, explored) {
  const palette = state.chamber.palette;
  const { grid } = state.maze;
  if (!explored) {
    ctx.fillStyle = '#16233a';
    ctx.fillRect(left, top, tile, tile);
    ctx.fillStyle = '#1d2e4a';
    ctx.fillRect(left + 1, top + 1, tile - 2, Math.max(3, tile * 0.22));
    ctx.strokeStyle = 'rgba(120,155,205,0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, tile - 1, tile - 1);
    return;
  }
  // Bevelled stone block: lit top face, darker body, brick seams.
  ctx.fillStyle = palette.wallFace;
  ctx.fillRect(left, top, tile, tile);
  const bevel = Math.max(3, tile * 0.24);
  ctx.fillStyle = palette.wallTop;
  ctx.fillRect(left + 1, top + 1, tile - 2, bevel);
  ctx.fillStyle = palette.wallEdge;
  ctx.globalAlpha = 0.75;
  ctx.fillRect(left + 1, top + 1, tile - 2, Math.max(1.5, tile * 0.055));
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  const seamY = top + tile * (0.55 + tileHash(x, y, 3) * 0.2);
  ctx.beginPath();
  ctx.moveTo(left + 2, seamY);
  ctx.lineTo(left + tile - 2, seamY);
  const seamX = left + tile * (0.3 + tileHash(x, y, 4) * 0.4);
  ctx.moveTo(seamX, top + bevel + 1);
  ctx.lineTo(seamX, seamY);
  ctx.stroke();
  // Moss / ember / frost flecks in the chamber accent.
  if (tileHash(x, y, 5) > 0.55) {
    ctx.fillStyle = palette.accent;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(left + tile * (0.18 + tileHash(x, y, 6) * 0.64), top + bevel * 0.55, Math.max(1.3, tile * 0.06), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Bright rim where the wall meets a corridor, so routes pop.
  ctx.fillStyle = palette.wallEdge;
  ctx.globalAlpha = 0.55;
  if (y + 1 < grid.length && grid[y + 1][x] !== TILE_WALL) ctx.fillRect(left, top + tile - 2, tile, 2);
  if (x + 1 < grid[0].length && grid[y][x + 1] !== TILE_WALL) ctx.fillRect(left + tile - 2, top, 2, tile);
  ctx.globalAlpha = 1;
}

function tileCenter(geo, x, y) {
  return { cx: geo.originX + (x + 0.5) * geo.tile, cy: geo.originY + (y + 0.5) * geo.tile };
}

// The walked route stays on the stone as a chalk line with footprints:
// wrong turns are visible history, and the way back is never a guess.
function drawTrail(ctx, state, geo) {
  if (state.trail.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(243,234,210,0.30)';
  ctx.lineWidth = Math.max(2, geo.tile * 0.10);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([geo.tile * 0.28, geo.tile * 0.20]);
  ctx.beginPath();
  state.trail.forEach((key, index) => {
    const comma = key.indexOf(',');
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    const { cx, cy } = tileCenter(geo, x, y);
    if (index === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(243,234,210,0.55)';
  const step = state.trail.length > 220 ? 2 : 1;
  for (let i = 0; i < state.trail.length; i += step) {
    const key = state.trail[i];
    const comma = key.indexOf(',');
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    const { cx, cy } = tileCenter(geo, x, y);
    const side = i % 2 === 0 ? -1 : 1;
    ctx.beginPath();
    ctx.ellipse(cx + side * geo.tile * 0.10, cy + geo.tile * 0.06, geo.tile * 0.075, geo.tile * 0.11, 0.4 * side, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFeatures(ctx, state, geo) {
  const tile = geo.tile;
  // Start camp marker.
  const start = tileCenter(geo, state.maze.start.x, state.maze.start.y);
  if (state.explored.has(tileKey(state.maze.start.x, state.maze.start.y))) {
    ctx.save();
    ctx.strokeStyle = INK.parchment;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(start.cx - tile * 0.16, start.cy + tile * 0.30);
    ctx.lineTo(start.cx - tile * 0.16, start.cy - tile * 0.34);
    ctx.stroke();
    ctx.fillStyle = INK.gold;
    ctx.beginPath();
    ctx.moveTo(start.cx - tile * 0.16, start.cy - tile * 0.34);
    ctx.lineTo(start.cx + tile * 0.22, start.cy - tile * 0.22);
    ctx.lineTo(start.cx - tile * 0.16, start.cy - tile * 0.10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const trapKey of state.maze.traps) {
    if (!state.explored.has(trapKey)) continue;
    const comma = trapKey.indexOf(',');
    const x = Number(trapKey.slice(0, comma));
    const y = Number(trapKey.slice(comma + 1));
    drawTrap(ctx, geo, x, y);
  }

  for (const item of state.maze.items.values()) {
    if (item.taken || !state.explored.has(tileKey(item.x, item.y))) continue;
    const { cx, cy } = tileCenter(geo, item.x, item.y);
    if (item.type === 'key') drawKey(ctx, cx, cy, tile);
    else if (item.type === 'flask') drawFlask(ctx, cx, cy, tile);
    else if (item.type === 'shard') drawShard(ctx, cx, cy, tile);
    else if (item.type === 'ink') drawInkPot(ctx, cx, cy, tile);
  }

  drawGate(ctx, state, geo);

  // Chalk marks: bright crosses, the recall anchor ringed in gold.
  for (const markKey of state.chalkMarks) {
    const comma = markKey.indexOf(',');
    const x = Number(markKey.slice(0, comma));
    const y = Number(markKey.slice(comma + 1));
    const { cx, cy } = tileCenter(geo, x, y);
    const r = tile * 0.26;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2.4, tile * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
    if (state.checkpoint && state.checkpoint.x === x && state.checkpoint.y === y) {
      ctx.strokeStyle = INK.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.40, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTrap(ctx, geo, x, y) {
  const tile = geo.tile;
  const left = geo.originX + x * tile;
  const top = geo.originY + y * tile;
  ctx.save();
  ctx.fillStyle = 'rgba(20,10,16,0.72)';
  roundedRect(ctx, left + tile * 0.08, top + tile * 0.14, tile * 0.84, tile * 0.72, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251,113,133,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const spikeX = left + tile * (0.20 + i * 0.20);
    const baseY = top + tile * 0.80;
    const tipY = top + tile * (0.30 + (i % 2) * 0.08);
    ctx.fillStyle = '#d7dee9';
    ctx.beginPath();
    ctx.moveTo(spikeX - tile * 0.075, baseY);
    ctx.lineTo(spikeX, tipY);
    ctx.lineTo(spikeX + tile * 0.075, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = INK.danger;
    ctx.beginPath();
    ctx.moveTo(spikeX - tile * 0.030, tipY + tile * 0.13);
    ctx.lineTo(spikeX, tipY);
    ctx.lineTo(spikeX + tile * 0.030, tipY + tile * 0.13);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function glowDot(ctx, cx, cy, radius, color) {
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawKey(ctx, cx, cy, tile) {
  ctx.save();
  glowDot(ctx, cx, cy, tile * 0.62, 'rgba(245,196,81,0.45)');
  ctx.strokeStyle = INK.gold;
  ctx.fillStyle = INK.gold;
  ctx.lineWidth = Math.max(2.6, tile * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - tile * 0.18, cy - tile * 0.10, tile * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.05, cy + tile * 0.02);
  ctx.lineTo(cx + tile * 0.30, cy + tile * 0.30);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + tile * 0.18, cy + tile * 0.18);
  ctx.lineTo(cx + tile * 0.30, cy + tile * 0.08);
  ctx.moveTo(cx + tile * 0.27, cy + tile * 0.27);
  ctx.lineTo(cx + tile * 0.40, cy + tile * 0.17);
  ctx.stroke();
  ctx.restore();
}

function drawFlask(ctx, cx, cy, tile) {
  ctx.save();
  glowDot(ctx, cx, cy, tile * 0.55, 'rgba(45,212,191,0.40)');
  ctx.fillStyle = '#0f766e';
  roundedRect(ctx, cx - tile * 0.17, cy - tile * 0.08, tile * 0.34, tile * 0.40, tile * 0.12);
  ctx.fill();
  ctx.fillStyle = INK.tealBright;
  roundedRect(ctx, cx - tile * 0.12, cy + tile * 0.02, tile * 0.24, tile * 0.24, tile * 0.08);
  ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.fillRect(cx - tile * 0.07, cy - tile * 0.30, tile * 0.14, tile * 0.16);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx - tile * 0.05, cy + tile * 0.10, Math.max(1.4, tile * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShard(ctx, cx, cy, tile) {
  ctx.save();
  glowDot(ctx, cx, cy, tile * 0.58, 'rgba(192,132,252,0.42)');
  ctx.fillStyle = '#c084fc';
  ctx.strokeStyle = '#f3e8ff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - tile * 0.36);
  ctx.lineTo(cx + tile * 0.20, cy - tile * 0.02);
  ctx.lineTo(cx + tile * 0.08, cy + tile * 0.34);
  ctx.lineTo(cx - tile * 0.14, cy + tile * 0.30);
  ctx.lineTo(cx - tile * 0.22, cy - tile * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - tile * 0.36);
  ctx.lineTo(cx - tile * 0.02, cy + tile * 0.30);
  ctx.stroke();
  ctx.restore();
}

function drawInkPot(ctx, cx, cy, tile) {
  ctx.save();
  glowDot(ctx, cx, cy, tile * 0.5, 'rgba(125,211,252,0.35)');
  ctx.fillStyle = '#1e293b';
  roundedRect(ctx, cx - tile * 0.20, cy - tile * 0.02, tile * 0.40, tile * 0.34, tile * 0.08);
  ctx.fill();
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.ellipse(cx, cy - tile * 0.02, tile * 0.16, tile * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f3ead2';
  ctx.lineWidth = Math.max(1.8, tile * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx + tile * 0.04, cy - tile * 0.04);
  ctx.lineTo(cx + tile * 0.30, cy - tile * 0.36);
  ctx.stroke();
  ctx.restore();
}

function drawGate(ctx, state, geo) {
  const tile = geo.tile;
  const gate = state.maze.gate;
  const left = geo.originX + gate.x * tile;
  const top = geo.originY + gate.y * tile;
  const explored = state.explored.has(tileKey(gate.x, gate.y));
  const color = state.chamber.gateColor;
  ctx.save();
  ctx.globalAlpha = explored ? 1 : 0.45;
  glowDot(ctx, left + tile / 2, top + tile / 2, tile * 0.8, 'rgba(245,196,81,0.28)');
  ctx.fillStyle = 'rgba(10,14,24,0.85)';
  ctx.fillRect(left + 1, top + 1, tile - 2, tile - 2);
  const barCount = 4;
  const barHeight = state.maze.gateOpen ? tile * 0.30 : tile * 0.92;
  ctx.fillStyle = color;
  for (let i = 0; i < barCount; i += 1) {
    const barX = left + tile * (0.14 + i * 0.22);
    roundedRect(ctx, barX, top + tile * 0.04, Math.max(2.4, tile * 0.10), barHeight, 2);
    ctx.fill();
  }
  ctx.fillRect(left + tile * 0.06, top + tile * 0.04, tile * 0.88, Math.max(2.4, tile * 0.09));
  if (!state.maze.gateOpen) {
    ctx.fillRect(left + tile * 0.06, top + tile * 0.52, tile * 0.88, Math.max(2.4, tile * 0.09));
    // Padlock.
    const cx = left + tile / 2;
    const cy = top + tile * 0.56;
    ctx.strokeStyle = INK.gold;
    ctx.lineWidth = Math.max(2, tile * 0.07);
    ctx.beginPath();
    ctx.arc(cx, cy - tile * 0.10, tile * 0.13, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = INK.gold;
    roundedRect(ctx, cx - tile * 0.17, cy - tile * 0.10, tile * 0.34, tile * 0.30, 3);
    ctx.fill();
    ctx.fillStyle = '#3a2a08';
    ctx.beginPath();
    ctx.arc(cx, cy + tile * 0.03, Math.max(1.6, tile * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawExitBeacon(ctx, state, geo) {
  const tile = geo.tile;
  const exit = state.maze.exit;
  const { cx, cy } = tileCenter(geo, exit.x, exit.y);
  const pulse = 0.85 + Math.sin(state.animTime * 3.2) * 0.15;
  ctx.save();
  glowDot(ctx, cx, cy, tile * 1.9 * pulse, 'rgba(45,212,191,0.50)');
  glowDot(ctx, cx, cy, tile * 1.0, 'rgba(245,196,81,0.35)');
  // Arched doorway.
  const doorW = tile * 0.78;
  const doorH = tile * 0.96;
  const doorX = cx - doorW / 2;
  const doorY = cy - doorH / 2 + tile * 0.06;
  ctx.fillStyle = '#083f3a';
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = Math.max(2.2, tile * 0.08);
  ctx.beginPath();
  ctx.moveTo(doorX, doorY + doorH);
  ctx.lineTo(doorX, doorY + doorW / 2);
  ctx.arc(cx, doorY + doorW / 2, doorW / 2, Math.PI, 0);
  ctx.lineTo(doorX + doorW, doorY + doorH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const inner = ctx.createLinearGradient(0, doorY, 0, doorY + doorH);
  inner.addColorStop(0, '#5ff5dd');
  inner.addColorStop(1, '#0d9488');
  ctx.fillStyle = inner;
  ctx.globalAlpha = 0.88;
  const inset = tile * 0.12;
  ctx.beginPath();
  ctx.moveTo(doorX + inset, doorY + doorH);
  ctx.lineTo(doorX + inset, doorY + doorW / 2);
  ctx.arc(cx, doorY + doorW / 2, doorW / 2 - inset, Math.PI, 0);
  ctx.lineTo(doorX + doorW - inset, doorY + doorH);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  drawStar(ctx, cx, cy + tile * 0.08, tile * 0.20, '#fff7d6');
  // EXIT sign, wide enough to read at thumbnail size.
  const signW = Math.max(64, tile * 1.9);
  const signH = Math.max(24, tile * 0.62);
  const signX = clamp(cx - signW / 2, MAZE_VIEW.x + 8, MAZE_VIEW.x + MAZE_VIEW.width - signW - 8);
  const signY = Math.max(MAZE_VIEW.y + HEADER_H + 6, doorY - signH - tile * 0.28);
  ctx.fillStyle = '#04211d';
  ctx.strokeStyle = INK.tealBright;
  ctx.lineWidth = 2;
  roundedRect(ctx, signX, signY, signW, signH, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK.tealBright;
  ctx.font = 'bold ' + Math.round(signH * 0.66) + 'px ' + FONT_UI;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ EXIT', signX + signW / 2, signY + signH / 2 + 1);
  ctx.textAlign = 'left';
  ctx.restore();
}

export function drawStar(ctx, cx, cy, radius, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawClickPath(ctx, state, geo) {
  if (state.clickPath.length === 0) return;
  ctx.save();
  ctx.fillStyle = INK.tealBright;
  state.clickPath.forEach((tile, index) => {
    const { cx, cy } = tileCenter(geo, tile.x, tile.y);
    ctx.globalAlpha = 0.35 + 0.5 * (1 - index / state.clickPath.length);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2.4, geo.tile * 0.10), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawPlayer(ctx, state, geo) {
  const tile = geo.tile;
  const player = state.player;
  const { cx, cy } = tileCenter(geo, player.renderX, player.renderY);
  const bob = player.moveProgress < 1 ? Math.abs(Math.sin(player.bobPhase)) * tile * 0.05 : Math.sin(state.animTime * 2.4) * tile * 0.02;
  const bodyY = cy - bob;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.40)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.36, tile * 0.30, tile * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(0, bodyY - tile * 0.4, 0, bodyY + tile * 0.42);
  cloak.addColorStop(0, '#155e63');
  cloak.addColorStop(1, '#0b3542');
  ctx.fillStyle = cloak;
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = Math.max(1.6, tile * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx, bodyY - tile * 0.44);
  ctx.quadraticCurveTo(cx + tile * 0.34, bodyY - tile * 0.30, cx + tile * 0.30, bodyY + tile * 0.38);
  ctx.quadraticCurveTo(cx, bodyY + tile * 0.50, cx - tile * 0.30, bodyY + tile * 0.38);
  ctx.quadraticCurveTo(cx - tile * 0.34, bodyY - tile * 0.30, cx, bodyY - tile * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#0e4a52';
  ctx.beginPath();
  ctx.arc(cx, bodyY - tile * 0.26, tile * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(cx, bodyY - tile * 0.22, tile * 0.155, 0, Math.PI * 2);
  ctx.fill();
  const look = { east: [0.05, 0], west: [-0.05, 0], north: [0, -0.04], south: [0, 0.03] }[player.facing] || [0, 0];
  ctx.fillStyle = '#26303c';
  ctx.beginPath();
  ctx.arc(cx + (look[0] - 0.055) * tile, bodyY - tile * 0.23 + look[1] * tile, Math.max(1.3, tile * 0.032), 0, Math.PI * 2);
  ctx.arc(cx + (look[0] + 0.055) * tile, bodyY - tile * 0.23 + look[1] * tile, Math.max(1.3, tile * 0.032), 0, Math.PI * 2);
  ctx.fill();
  // Scarf in the chamber accent.
  ctx.strokeStyle = state.chamber.palette.accent;
  ctx.lineWidth = Math.max(2.4, tile * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.16, bodyY - tile * 0.06);
  ctx.quadraticCurveTo(cx, bodyY + tile * 0.04, cx + tile * 0.18, bodyY - tile * 0.08);
  ctx.stroke();
  // Satchel with the rolled map.
  ctx.fillStyle = '#8a5a2b';
  roundedRect(ctx, cx - tile * 0.34, bodyY + tile * 0.08, tile * 0.20, tile * 0.24, 3);
  ctx.fill();
  ctx.strokeStyle = INK.parchment;
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.30, bodyY + tile * 0.10);
  ctx.lineTo(cx - tile * 0.20, bodyY - tile * 0.08);
  ctx.stroke();
  // Lantern, held toward the facing side.
  const side = player.facing === 'west' ? -1 : 1;
  const lanternX = cx + side * tile * 0.38;
  const lanternY = bodyY + tile * 0.10 + Math.sin(state.animTime * 3.1) * tile * 0.02;
  ctx.strokeStyle = '#3a2a12';
  ctx.lineWidth = Math.max(1.8, tile * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx + side * tile * 0.20, bodyY - tile * 0.02);
  ctx.lineTo(lanternX, lanternY - tile * 0.16);
  ctx.stroke();
  glowDot(ctx, lanternX, lanternY, tile * 0.85, 'rgba(255,176,72,0.55)');
  ctx.fillStyle = '#2b1d08';
  roundedRect(ctx, lanternX - tile * 0.13, lanternY - tile * 0.17, tile * 0.26, tile * 0.34, 4);
  ctx.fill();
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  const flame = ctx.createRadialGradient(lanternX, lanternY, 0, lanternX, lanternY, tile * 0.13);
  flame.addColorStop(0, '#fff3c4');
  flame.addColorStop(0.55, '#ffb048');
  flame.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(lanternX, lanternY, tile * 0.09, tile * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLanternLight(ctx, state, geo) {
  const { cx, cy } = tileCenter(geo, state.player.renderX, state.player.renderY);
  const radius = lanternRadius(state) * geo.tile;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  warm.addColorStop(0, 'rgba(255,190,90,0.20)');
  warm.addColorStop(0.55, 'rgba(255,160,70,0.08)');
  warm.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = warm;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCompassArrow(ctx, state, geo) {
  const bearing = compassBearing(state);
  const { cx, cy } = tileCenter(geo, state.player.renderX, state.player.renderY);
  const length = geo.tile * 2.3;
  const tipX = cx + Math.cos(bearing.angle) * length;
  const tipY = cy + Math.sin(bearing.angle) * length;
  ctx.save();
  ctx.strokeStyle = INK.gold;
  ctx.fillStyle = INK.gold;
  ctx.lineWidth = Math.max(3.4, geo.tile * 0.13);
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(245,196,81,0.8)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(bearing.angle) * geo.tile * 0.55, cy + Math.sin(bearing.angle) * geo.tile * 0.55);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  const head = geo.tile * 0.34;
  ctx.beginPath();
  ctx.moveTo(tipX + Math.cos(bearing.angle) * head * 0.7, tipY + Math.sin(bearing.angle) * head * 0.7);
  ctx.lineTo(tipX + Math.cos(bearing.angle + 2.55) * head, tipY + Math.sin(bearing.angle + 2.55) * head);
  ctx.lineTo(tipX + Math.cos(bearing.angle - 2.55) * head, tipY + Math.sin(bearing.angle - 2.55) * head);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.font = 'bold 14px ' + FONT_UI;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.tealBright;
  ctx.fillText('EXIT ' + bearing.distance, tipX, tipY - geo.tile * 0.78);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawFlashes(ctx, state, geo) {
  if (state.flareFlashUntil && state.animTime < state.flareFlashUntil) {
    const { cx, cy } = tileCenter(geo, state.player.renderX, state.player.renderY);
    ctx.save();
    ctx.globalAlpha = 0.35;
    glowDot(ctx, cx, cy, geo.tile * 4.4, 'rgba(255,240,190,0.85)');
    ctx.restore();
  }
  if (state.trapFlashUntil && state.animTime < state.trapFlashUntil) {
    ctx.save();
    ctx.fillStyle = 'rgba(251,113,133,0.16)';
    ctx.fillRect(MAZE_VIEW.x, MAZE_VIEW.y, MAZE_VIEW.width, MAZE_VIEW.height);
    ctx.restore();
  }
}

function drawMessageBar(ctx, state) {
  const y = MAZE_VIEW.y + MAZE_VIEW.height - MESSAGE_H;
  ctx.fillStyle = 'rgba(10,16,28,0.94)';
  ctx.fillRect(MAZE_VIEW.x, y, MAZE_VIEW.width, MESSAGE_H);
  ctx.fillStyle = state.chamber.palette.accent;
  ctx.font = 'bold 17px ' + FONT_UI;
  ctx.textBaseline = 'middle';
  ctx.fillText('◆', MAZE_VIEW.x + 16, y + MESSAGE_H / 2 + 1);
  ctx.fillStyle = INK.parchment;
  ctx.font = '600 17.5px ' + FONT_UI;
  const text = state.animTime <= state.messageUntil && state.message
    ? state.message
    : 'WASD / arrows or click a corridor to walk. C chalk · F flare · R recall · Space compass.';
  ctx.fillText(text, MAZE_VIEW.x + 42, y + MESSAGE_H / 2 + 1);
}
