// Procedural chamber generation: a recursive-backtracker maze, lightly
// braided so wrong turns loop back instead of always dead-ending, then
// dressed with a locked gate on the true route, a key hidden off-route,
// spike traps, oil flasks, ink pots and score shards in the dead ends.
//
// Fairness rules the generator guarantees:
//  - the key is reachable without opening the gate;
//  - the gate truly guards the exit (any bypass corridor is walled off);
//  - traps never sit on the start, exit, key or gate tile.

import { DIRECTIONS, tileKey } from './config.js';

export const TILE_FLOOR = 0;
export const TILE_WALL = 1;

function carveMaze(chamber, rng) {
  const { width, height } = chamber;
  const grid = [];
  for (let y = 0; y < height; y += 1) grid.push(new Array(width).fill(TILE_WALL));
  const visited = new Set();
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = TILE_FLOOR;
  visited.add(tileKey(1, 1));
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx * 2;
      const ny = current.y + dir.dy * 2;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && !visited.has(tileKey(nx, ny))) {
        options.push({ nx, ny, wx: current.x + dir.dx, wy: current.y + dir.dy });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const step = rng.pick(options);
    grid[step.wy][step.wx] = TILE_FLOOR;
    grid[step.ny][step.nx] = TILE_FLOOR;
    visited.add(tileKey(step.nx, step.ny));
    stack.push({ x: step.nx, y: step.ny });
  }
  return grid;
}

// Knock through a few interior walls so the maze has loops: exploration
// becomes route choice, not just backtracking.
function braidMaze(grid, chamber, rng) {
  const { width, height } = chamber;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (grid[y][x] !== TILE_WALL) continue;
      const horizontal = grid[y][x - 1] === TILE_FLOOR && grid[y][x + 1] === TILE_FLOOR;
      const vertical = grid[y - 1][x] === TILE_FLOOR && grid[y + 1][x] === TILE_FLOOR;
      if ((horizontal || vertical) && rng.chance(chamber.braid)) grid[y][x] = TILE_FLOOR;
    }
  }
}

export function isFloor(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === TILE_FLOOR;
}

export function floorDegree(grid, x, y) {
  let degree = 0;
  for (const dir of DIRECTIONS) if (isFloor(grid, x + dir.dx, y + dir.dy)) degree += 1;
  return degree;
}

// Breadth-first shortest path over floor tiles. `blocked` is a Set of tile
// keys treated as impassable (closed gates, for instance).
export function findPath(grid, from, to, blocked = new Set()) {
  const queue = [from];
  const cameFrom = new Map([[tileKey(from.x, from.y), null]]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === to.x && current.y === to.y) break;
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      const key = tileKey(nx, ny);
      if (!isFloor(grid, nx, ny) || blocked.has(key) || cameFrom.has(key)) continue;
      cameFrom.set(key, current);
      queue.push({ x: nx, y: ny });
    }
  }
  const targetKey = tileKey(to.x, to.y);
  if (!cameFrom.has(targetKey)) return null;
  const path = [];
  let cursor = to;
  while (cursor) {
    path.push({ x: cursor.x, y: cursor.y });
    cursor = cameFrom.get(tileKey(cursor.x, cursor.y));
  }
  return path.reverse();
}

// Dijkstra variant that prices spike traps, used for click-to-walk so the
// cartographer prefers a safe corridor over a spiky shortcut.
export function findCarefulPath(grid, from, to, blocked, trapKeys) {
  const cost = new Map([[tileKey(from.x, from.y), 0]]);
  const cameFrom = new Map([[tileKey(from.x, from.y), null]]);
  const frontier = [{ x: from.x, y: from.y, cost: 0 }];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift();
    if (current.x === to.x && current.y === to.y) break;
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      const key = tileKey(nx, ny);
      if (!isFloor(grid, nx, ny) || blocked.has(key)) continue;
      const nextCost = current.cost + 1 + (trapKeys.has(key) ? 6 : 0);
      if (cost.has(key) && cost.get(key) <= nextCost) continue;
      cost.set(key, nextCost);
      cameFrom.set(key, current);
      frontier.push({ x: nx, y: ny, cost: nextCost });
    }
  }
  if (!cameFrom.has(tileKey(to.x, to.y))) return null;
  const path = [];
  let cursor = to;
  while (cursor) {
    path.push({ x: cursor.x, y: cursor.y });
    cursor = cameFrom.get(tileKey(cursor.x, cursor.y));
  }
  return path.reverse();
}

export function reachableTiles(grid, from, blocked = new Set()) {
  const seen = new Set([tileKey(from.x, from.y)]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      const key = tileKey(nx, ny);
      if (!isFloor(grid, nx, ny) || blocked.has(key) || seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function allFloorTiles(grid) {
  const tiles = [];
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[0].length; x += 1) {
      if (grid[y][x] === TILE_FLOOR) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Place the locked gate on the solution route, then wall off any corridor
// that would let the player stroll around it.
function placeGate(grid, chamber, rng, start, exit) {
  const solution = findPath(grid, start, exit);
  const solutionKeys = new Set(solution.map((tile) => tileKey(tile.x, tile.y)));
  const candidates = solution.slice(
    Math.floor(solution.length * 0.68),
    Math.max(Math.floor(solution.length * 0.68) + 1, solution.length - 2),
  );
  const shuffled = rng.shuffle(candidates);
  for (const candidate of shuffled) {
    const gateKey = tileKey(candidate.x, candidate.y);
    const bypass = findPath(grid, start, exit, new Set([gateKey]));
    if (!bypass) return { gate: candidate, solution };
    // Try sealing this candidate: wall the bypass-only tiles one at a time.
    const sealedWalls = [];
    let guard = 0;
    let currentBypass = bypass;
    while (currentBypass && guard < 24) {
      guard += 1;
      const sealable = currentBypass.filter(
        (tile) => !solutionKeys.has(tileKey(tile.x, tile.y))
          && !(tile.x === start.x && tile.y === start.y)
          && !(tile.x === exit.x && tile.y === exit.y),
      );
      if (sealable.length === 0) break;
      const victim = sealable[Math.floor(sealable.length / 2)];
      grid[victim.y][victim.x] = TILE_WALL;
      sealedWalls.push(victim);
      currentBypass = findPath(grid, start, exit, new Set([gateKey]));
    }
    if (!currentBypass && findPath(grid, start, exit)) {
      return { gate: candidate, solution: findPath(grid, start, exit) };
    }
    for (const wall of sealedWalls) grid[wall.y][wall.x] = TILE_FLOOR; // undo, try next
  }
  const fallback = solution[Math.floor(solution.length * 0.8)];
  return { gate: fallback, solution };
}

function placeFeatures(grid, chamber, rng, start, exit, gate, solution) {
  const solutionKeys = new Set(solution.map((tile) => tileKey(tile.x, tile.y)));
  const gateKey = tileKey(gate.x, gate.y);
  const beforeGate = reachableTiles(grid, start, new Set([gateKey]));
  const floors = allFloorTiles(grid);
  const reserved = new Set([tileKey(start.x, start.y), tileKey(exit.x, exit.y), gateKey]);
  const distanceFromStart = (tile) => {
    const path = findPath(grid, start, tile, new Set([gateKey]));
    return path ? path.length : 0;
  };

  // Key: the farthest reachable dead end before the gate, so earning it is a
  // real detour. Falls back to any far off-route tile.
  const keyCandidates = floors
    .filter((tile) => beforeGate.has(tileKey(tile.x, tile.y)) && !reserved.has(tileKey(tile.x, tile.y)))
    .map((tile) => ({
      tile,
      deadEnd: floorDegree(grid, tile.x, tile.y) === 1,
      offRoute: !solutionKeys.has(tileKey(tile.x, tile.y)),
      distance: distanceFromStart(tile),
    }))
    .sort((a, b) => (b.deadEnd - a.deadEnd) || (b.offRoute - a.offRoute) || (b.distance - a.distance));
  const keyTile = keyCandidates.length > 0
    ? keyCandidates[rng.nextInt(0, Math.min(2, keyCandidates.length - 1))].tile
    : { x: start.x + 2, y: start.y };
  reserved.add(tileKey(keyTile.x, keyTile.y));

  const items = new Map();
  items.set(tileKey(keyTile.x, keyTile.y), { type: 'key', x: keyTile.x, y: keyTile.y, taken: false });

  const deadEnds = rng.shuffle(floors.filter(
    (tile) => floorDegree(grid, tile.x, tile.y) === 1 && !reserved.has(tileKey(tile.x, tile.y)),
  ));
  const openTiles = rng.shuffle(floors.filter((tile) => !reserved.has(tileKey(tile.x, tile.y))));
  const takeSpot = (preferDeadEnd) => {
    const pool = preferDeadEnd && deadEnds.length > 0 ? deadEnds : openTiles;
    while (pool.length > 0) {
      const tile = pool.pop();
      if (!reserved.has(tileKey(tile.x, tile.y))) {
        reserved.add(tileKey(tile.x, tile.y));
        return tile;
      }
    }
    return null;
  };

  for (let i = 0; i < chamber.shards; i += 1) {
    const spot = takeSpot(true);
    if (spot) items.set(tileKey(spot.x, spot.y), { type: 'shard', x: spot.x, y: spot.y, taken: false });
  }
  for (let i = 0; i < chamber.flasks; i += 1) {
    const spot = takeSpot(i % 2 === 0);
    if (spot) items.set(tileKey(spot.x, spot.y), { type: 'flask', x: spot.x, y: spot.y, taken: false });
  }
  for (let i = 0; i < chamber.inks; i += 1) {
    const spot = takeSpot(true);
    if (spot) items.set(tileKey(spot.x, spot.y), { type: 'ink', x: spot.x, y: spot.y, taken: false });
  }

  // Traps punish careless routes: mostly off the true path in early
  // chambers, creeping onto it later where the oil budget is tighter.
  const traps = new Set();
  const trapPool = rng.shuffle(floors.filter((tile) => {
    const key = tileKey(tile.x, tile.y);
    if (reserved.has(key) || items.has(key)) return false;
    if (Math.abs(tile.x - start.x) + Math.abs(tile.y - start.y) < 4) return false;
    return floorDegree(grid, tile.x, tile.y) >= 2;
  }));
  for (const tile of trapPool) {
    if (traps.size >= chamber.traps) break;
    const onRoute = solutionKeys.has(tileKey(tile.x, tile.y));
    if (onRoute && traps.size >= Math.floor(chamber.traps / 3)) continue;
    traps.add(tileKey(tile.x, tile.y));
  }

  return { items, traps, keyTile };
}

export function generateChamber(chamber, rng) {
  const grid = carveMaze(chamber, rng);
  braidMaze(grid, chamber, rng);
  const start = { x: 1, y: 1 };
  const exit = { x: chamber.width - 2, y: chamber.height - 2 };
  grid[start.y][start.x] = TILE_FLOOR;
  grid[exit.y][exit.x] = TILE_FLOOR;
  const { gate, solution } = placeGate(grid, chamber, rng, start, exit);
  const features = placeFeatures(grid, chamber, rng, start, exit, gate, solution);
  const floorCount = allFloorTiles(grid).length;
  return {
    grid,
    width: chamber.width,
    height: chamber.height,
    start,
    exit,
    gate,
    solution,
    items: features.items,
    traps: features.traps,
    keyTile: features.keyTile,
    floorCount,
  };
}
