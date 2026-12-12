// Maze growing for Emberwick: a seeded recursive backtracker, lightly braided
// so loops exist, then the furniture of a depth is placed with intent — the
// gilded door at the far end of the longest walk, brass gates across the true
// path with their keys hidden in side branches, gems in dead ends where a
// wrong turn can still pay, oil where a careful runner needs it.
import { randInt, shuffle } from "./rng.js";

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;

export const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S, name: "north" },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W, name: "east" },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N, name: "south" },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E, name: "west" },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function hasWall(maze, x, y, dir) {
  return (maze.walls[cellIndex(maze, x, y)] & dir.wall) !== 0;
}

// An undirected edge between two neighbouring cells, as one comparable string.
export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by) ? ax + "," + ay + ">" + bx + "," + by : bx + "," + by + ">" + ax + "," + ay;
}

export function growMaze(rng, cols, rows, braid) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  seen[(rows - 1) * cols] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!seen[ny * cols + nx]) options.push({ dir, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const step = options[Math.floor(rng() * options.length)];
    walls[cur.y * cols + cur.x] &= ~step.dir.wall;
    walls[step.ny * cols + step.nx] &= ~step.dir.opposite;
    seen[step.ny * cols + step.nx] = 1;
    stack.push({ x: step.nx, y: step.ny });
  }
  const maze = { cols, rows, walls };
  // Braiding knocks through some dead-end walls, trading pure tree for loops:
  // a chased runner can juke, and a wrong turn is not always a full retreat.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (degreeOf(maze, x, y) !== 1 || rng() > braid) continue;
      const closed = DIRS.filter((dir) => {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        return inBounds(maze, nx, ny) && hasWall(maze, x, y, dir);
      });
      if (closed.length === 0) continue;
      const dir = closed[Math.floor(rng() * closed.length)];
      walls[y * cols + x] &= ~dir.wall;
      walls[(y + dir.dy) * cols + (x + dir.dx)] &= ~dir.opposite;
    }
  }
  return maze;
}

export function degreeOf(maze, x, y) {
  let degree = 0;
  for (const dir of DIRS) if (!hasWall(maze, x, y, dir)) degree++;
  return degree;
}

// Breadth-first distances from one cell; blockedEdges (a Set of edgeKey) are
// treated as walls, which is how a key is kept on the near side of its gate.
export function bfsDistances(maze, sx, sy, blockedEdges) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const dir of DIRS) {
      if (hasWall(maze, cur.x, cur.y, dir)) continue;
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (!inBounds(maze, nx, ny) || dist[ny * maze.cols + nx] >= 0) continue;
      if (blockedEdges && blockedEdges.has(edgeKey(cur.x, cur.y, nx, ny))) continue;
      dist[ny * maze.cols + nx] = dist[cur.y * maze.cols + cur.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function findPath(maze, sx, sy, tx, ty, blockedEdges) {
  const dist = bfsDistances(maze, tx, ty, blockedEdges);
  if (dist[sy * maze.cols + sx] < 0) return null;
  const path = [{ x: sx, y: sy }];
  let cx = sx;
  let cy = sy;
  while (cx !== tx || cy !== ty) {
    const here = dist[cy * maze.cols + cx];
    let moved = false;
    for (const dir of DIRS) {
      if (hasWall(maze, cx, cy, dir)) continue;
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (!inBounds(maze, nx, ny)) continue;
      if (blockedEdges && blockedEdges.has(edgeKey(cx, cy, nx, ny))) continue;
      if (dist[ny * maze.cols + nx] === here - 1) {
        cx = nx;
        cy = ny;
        path.push({ x: cx, y: cy });
        moved = true;
        break;
      }
    }
    if (!moved) return null;
  }
  return path;
}

function farthestCell(maze, dist, avoid) {
  let best = null;
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[y * maze.cols + x];
      if (d > bestDist && !(avoid && avoid.has(x + "," + y))) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return best;
}

// One depth of Emberwick, fully furnished. Level 1 teaches: no gate, no
// warden, a short walk. Each deeper level grows, locks, and watches more.
export function buildDepth(rng, level) {
  const cols = Math.min(13 + level * 2, 31);
  const rows = Math.min(9 + level * 2, 21);
  const braid = Math.max(0.08, 0.34 - level * 0.03);
  const maze = growMaze(rng, cols, rows, braid);
  const start = { x: 0, y: rows - 1 };
  const fromStart = bfsDistances(maze, start.x, start.y, null);
  const exit = farthestCell(maze, fromStart, null);
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y, null);
  const onSolution = new Set(solution.map((c) => c.x + "," + c.y));
  const taken = new Set([start.x + "," + start.y, exit.x + "," + exit.y]);

  // Brass gates across the true path; each key waits in a branch the runner
  // can reach before that gate, preferably a dead end worth the detour.
  const gateCount = level >= 4 ? 2 : level >= 2 ? 1 : 0;
  const gates = [];
  const keys = [];
  for (let g = 0; g < gateCount; g++) {
    const at = Math.floor(solution.length * (gateCount === 1 ? 0.55 : g === 0 ? 0.38 : 0.72));
    const a = solution[Math.max(1, at)];
    const b = solution[Math.min(solution.length - 1, at + 1)];
    gates.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, open: false, id: g });
  }
  const gateEdges = new Set(gates.map((g) => edgeKey(g.ax, g.ay, g.bx, g.by)));
  for (const gate of gates) {
    const nearSide = bfsDistances(maze, start.x, start.y, gateEdges);
    const candidates = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const id = x + "," + y;
        if (taken.has(id) || nearSide[y * cols + x] < 3) continue;
        const deadEnd = degreeOf(maze, x, y) === 1;
        const score = (deadEnd ? 100 : 0) + (onSolution.has(id) ? -60 : 0) + nearSide[y * cols + x] + rng() * 8;
        candidates.push({ x, y, score });
      }
    }
    candidates.sort((p, q) => q.score - p.score);
    const spot = candidates[0] || { x: start.x + 1, y: start.y };
    keys.push({ x: spot.x, y: spot.y, taken: false, gate: gate.id });
    taken.add(spot.x + "," + spot.y);
  }

  // Gems reward the wrong turn: dead ends off the true path first.
  const deadEnds = [];
  const openCells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const id = x + "," + y;
      if (taken.has(id)) continue;
      if (degreeOf(maze, x, y) === 1 && !onSolution.has(id)) deadEnds.push({ x, y });
      else if (!onSolution.has(id)) openCells.push({ x, y });
    }
  }
  const gemSpots = shuffle(rng, deadEnds).concat(shuffle(rng, openCells));
  const gems = gemSpots.slice(0, Math.min(3 + level, 10)).map((c) => ({ x: c.x, y: c.y, taken: false }));
  for (const gem of gems) taken.add(gem.x + "," + gem.y);

  // Oil flasks spread by distance so the lantern can always be argued back.
  const oilCount = 2 + Math.floor(level / 2);
  const oilCandidates = shuffle(rng, openCells.filter((c) => !taken.has(c.x + "," + c.y)));
  const oils = oilCandidates.slice(0, oilCount).map((c) => ({ x: c.x, y: c.y, taken: false }));
  for (const oil of oils) taken.add(oil.x + "," + oil.y);

  // Lantern posts on the true path: lit checkpoints a caught runner returns to.
  const posts = [0.34, 0.67].map((f) => {
    const c = solution[Math.floor(solution.length * f)];
    return { x: c.x, y: c.y, lit: false };
  });

  // Wardens patrol a corridor far from the start; deeper means more of them.
  const wardenCount = level >= 7 ? 3 : level >= 5 ? 2 : level >= 3 ? 1 : 0;
  const wardens = [];
  const patrolPool = shuffle(
    rng,
    solution.filter((c, i) => i > solution.length * 0.35 && i < solution.length - 2)
  );
  for (let w = 0; w < wardenCount && w < patrolPool.length; w++) {
    const home = patrolPool[w * 3] || patrolPool[w];
    const away = solution[Math.min(solution.length - 2, solution.indexOf(home) + randInt(rng, 4, 7))] || home;
    wardens.push({
      x: home.x + 0.5,
      y: home.y + 0.5,
      home: { x: home.x, y: home.y },
      away: { x: away.x, y: away.y },
      target: { x: away.x, y: away.y },
      path: [],
      facing: 0,
      alert: 0,
      speed: 1.55 + level * 0.07,
    });
  }

  // Wall torches: decoration that also tells the eye where corridors run.
  const torches = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (hasWall(maze, x, y, DIRS[0]) && rng() < 0.16) torches.push({ x, y });
    }
  }

  const par = Math.round(solution.length * 1.15 + gateCount * 18 + level * 4);
  return {
    level, cols, rows, walls: maze.walls, start, exit, solution,
    gates, keys, gems, oils, posts, wardens, torches, par,
    braid,
  };
}
