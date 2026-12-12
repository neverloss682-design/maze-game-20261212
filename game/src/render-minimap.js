// The cartographer's map: fog-black where the lantern has never been,
// parchment corridors where it has. It fills in tile by tile as you explore,
// which is the game's central promise made visible.

import { MINIMAP_BOX, INK, FONT_UI, tileKey } from './config.js';
import { TILE_WALL } from './maze-generator.js';
import { roundedRect, drawStar } from './render-maze.js';

export function drawMinimap(ctx, state) {
  const box = MINIMAP_BOX;
  ctx.save();
  roundedRect(ctx, box.x - 8, box.y - 34, box.width + 16, box.height + 46, 12);
  ctx.fillStyle = '#0d1524';
  ctx.fill();
  ctx.strokeStyle = INK.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = INK.gold;
  ctx.font = 'bold 16px ' + FONT_UI;
  ctx.textBaseline = 'middle';
  ctx.fillText('MAP — fills as you explore', box.x, box.y - 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK.tealBright;
  ctx.fillText(state.exploredPercent + '%', box.x + box.width, box.y - 17);
  ctx.textAlign = 'left';

  const { width, height, grid } = state.maze;
  const cell = Math.min(box.width / width, box.height / height);
  const mapW = cell * width;
  const mapH = cell * height;
  const originX = box.x + (box.width - mapW) / 2;
  const originY = box.y + (box.height - mapH) / 2;
  const palette = state.chamber.palette;

  // Parchment underlay for the inked region, fog for the rest.
  ctx.fillStyle = '#060b14';
  ctx.fillRect(originX, originY, mapW, mapH);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!state.explored.has(tileKey(x, y))) continue;
      const left = originX + x * cell;
      const top = originY + y * cell;
      if (grid[y][x] === TILE_WALL) {
        ctx.fillStyle = '#3b4c68';
        ctx.fillRect(left, top, cell, cell);
      } else {
        ctx.fillStyle = '#e8dcc0';
        ctx.fillRect(left, top, cell, cell);
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.18;
        ctx.fillRect(left, top, cell, cell);
        ctx.globalAlpha = 1;
      }
    }
  }

  // Walked route inked in amber over the parchment.
  ctx.fillStyle = 'rgba(217,119,6,0.85)';
  for (const key of state.trail) {
    const comma = key.indexOf(',');
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    ctx.beginPath();
    ctx.arc(originX + (x + 0.5) * cell, originY + (y + 0.5) * cell, Math.max(1.4, cell * 0.17), 0, Math.PI * 2);
    ctx.fill();
  }

  const marker = (tile, draw) => {
    draw(originX + (tile.x + 0.5) * cell, originY + (tile.y + 0.5) * cell);
  };

  // Gate and key appear once mapped; the exit star always glimmers.
  if (state.explored.has(tileKey(state.maze.gate.x, state.maze.gate.y)) && !state.maze.gateOpen) {
    marker(state.maze.gate, (cx, cy) => {
      ctx.fillStyle = state.chamber.gateColor;
      const s = Math.max(5, cell * 0.72);
      ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
      ctx.strokeStyle = '#0b1220';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
    });
  }
  for (const item of state.maze.items.values()) {
    if (item.taken || !state.explored.has(tileKey(item.x, item.y))) continue;
    if (item.type === 'key') {
      marker(item, (cx, cy) => {
        ctx.fillStyle = INK.gold;
        ctx.strokeStyle = '#7c5a08';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, cell * 0.34), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    } else if (item.type === 'flask') {
      marker(item, (cx, cy) => {
        ctx.fillStyle = INK.teal;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2.6, cell * 0.22), 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (item.type === 'shard') {
      marker(item, (cx, cy) => drawStar(ctx, cx, cy, Math.max(3.4, cell * 0.30), '#c084fc'));
    }
  }
  for (const trapKey of state.maze.traps) {
    if (!state.explored.has(trapKey)) continue;
    const comma = trapKey.indexOf(',');
    const x = Number(trapKey.slice(0, comma));
    const y = Number(trapKey.slice(comma + 1));
    ctx.strokeStyle = INK.danger;
    ctx.lineWidth = 1.8;
    const cx = originX + (x + 0.5) * cell;
    const cy = originY + (y + 0.5) * cell;
    const r = Math.max(2.6, cell * 0.24);
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }

  marker(state.maze.exit, (cx, cy) => {
    const pulse = 1 + Math.sin(state.animTime * 3.2) * 0.12;
    ctx.fillStyle = 'rgba(45,212,191,0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(8, cell * 0.75) * pulse, 0, Math.PI * 2);
    ctx.fill();
    drawStar(ctx, cx, cy, Math.max(6.5, cell * 0.52), INK.tealBright);
    ctx.strokeStyle = '#04211d';
    ctx.lineWidth = 1;
  });

  // Player: white-gold dot with a dark ring, impossible to lose.
  const px = originX + (state.player.renderX + 0.5) * cell;
  const py = originY + (state.player.renderY + 0.5) * cell;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4.6, cell * 0.36), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK.amber;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(2.2, cell * 0.18), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(243,234,210,0.35)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(originX, originY, mapW, mapH);

  // Legend, small but complete.
  const legendY = box.y + box.height + 2;
  ctx.font = '600 12.5px ' + FONT_UI;
  ctx.fillStyle = INK.parchmentDim;
  ctx.fillText('● you    ★ exit    ● key    ■ gate    ✕ trap    ● flask', box.x, legendY + 6);
  ctx.restore();
}
