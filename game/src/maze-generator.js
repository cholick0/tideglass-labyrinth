// maze-generator.js — procedural tidal labyrinths for Tideglass Labyrinth.
//
// A level is a rectangular grid of cells. Each cell knows which of its four
// glass walls stand. Generation carves a perfect maze with an iterative
// recursive backtracker, then braids a few extra loops so a wrong turn is a
// detour with a cost, not a dead stop. On top of the carved maze we place:
//   - the golden EXIT gate on the far side from the start,
//   - locked tide-doors on the solution path (level 2+) with a brass key
//     hidden in a branch the player must detour into,
//   - optional dawn-gems in dead ends, worth score,
//   - tide channels: shortcut passages the rising tide periodically seals.

export function makeSeededRandom(seed) {
  // mulberry32: tiny, fast, deterministic for a given seed.
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRECTIONS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

function emptyCell(x, y) {
  return { x, y, walls: { n: true, e: true, s: true, w: true }, visited: false };
}

export function levelSpec(level) {
  // Levels grow wider and taller, gain locked doors, and the tide quickens.
  const cols = Math.min(13 + level * 2, 27);
  const rows = Math.min(9 + Math.floor(level * 1.4), 17);
  return {
    level,
    cols,
    rows,
    doors: level >= 2 ? Math.min(1 + Math.floor(level / 2), 3) : 0,
    gems: 3 + level,
    braid: 0.10 + Math.min(level, 6) * 0.015,
    tidePeriodSeconds: Math.max(16 - level, 9),
    timeLimitSeconds: 75 + level * 22,
  };
}

function carvePerfectMaze(cells, cols, rows, rand) {
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!cells[ny][nx].visited) options.push({ dir, cell: cells[ny][nx] });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rand() * options.length)];
    current.walls[pick.dir.wall] = false;
    pick.cell.walls[pick.dir.opposite] = false;
    pick.cell.visited = true;
    stack.push(pick.cell);
  }
}

function braidLoops(cells, cols, rows, rand, braidChance) {
  // Knock out some dead-end walls so routes loop: wrong turns cost time and
  // steps instead of ending the run, and shortcuts exist to be found.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = cells[y][x];
      const standing = DIRECTIONS.filter((d) => cell.walls[d.wall]);
      if (standing.length !== 3) continue; // only dead ends
      if (rand() > braidChance) continue;
      const candidates = standing.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return nx >= 0 && ny >= 0 && nx < cols && ny < rows;
      });
      if (candidates.length === 0) continue;
      const dir = candidates[Math.floor(rand() * candidates.length)];
      cell.walls[dir.wall] = false;
      cells[y + dir.dy][x + dir.dx].walls[dir.opposite] = false;
    }
  }
}

export function neighboursOf(maze, x, y) {
  const cell = maze.cells[y][x];
  const out = [];
  for (const dir of DIRECTIONS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function solvePath(maze, from, to, blockedEdges = new Set()) {
  // Breadth-first search; blockedEdges holds "x,y>x,y" keys for locked doors
  // and flooded tide channels, so callers can ask "can I still get there?".
  const key = (x, y) => x + "," + y;
  const cameFrom = new Map();
  const queue = [{ x: from.x, y: from.y }];
  cameFrom.set(key(from.x, from.y), null);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === to.x && current.y === to.y) break;
    for (const next of neighboursOf(maze, current.x, current.y)) {
      const edge = key(current.x, current.y) + ">" + key(next.x, next.y);
      if (blockedEdges.has(edge)) continue;
      const k = key(next.x, next.y);
      if (cameFrom.has(k)) continue;
      cameFrom.set(k, current);
      queue.push(next);
    }
  }
  if (!cameFrom.has(key(to.x, to.y))) return null;
  const path = [];
  let cursor = { x: to.x, y: to.y };
  while (cursor) {
    path.push(cursor);
    cursor = cameFrom.get(key(cursor.x, cursor.y));
  }
  return path.reverse();
}

function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (neighboursOf(maze, x, y).length === 1) ends.push({ x, y });
    }
  }
  return ends;
}

function farthestCell(maze, from) {
  // BFS distances; the exit sits at a far corner region so the run is a trek.
  const dist = new Map([[from.x + "," + from.y, 0]]);
  const queue = [from];
  let far = from;
  while (queue.length > 0) {
    const current = queue.shift();
    const d = dist.get(current.x + "," + current.y);
    if (d > dist.get(far.x + "," + far.y)) far = current;
    for (const next of neighboursOf(maze, current.x, current.y)) {
      const k = next.x + "," + next.y;
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      queue.push(next);
    }
  }
  return { cell: far, dist };
}

function edgeKey(a, b) {
  return a.x + "," + a.y + ">" + b.x + "," + b.y;
}

function placeDoorsAndKeys(maze, solution, doorCount, rand) {
  // Doors sit ON the solution path; each key hides in a dead end reachable
  // before its door, so the player must detour, remember, and come back.
  const doors = [];
  const keys = [];
  if (doorCount === 0 || solution.length < 10) return { doors, keys };
  const ends = deadEnds(maze).filter(
    (e) => !(e.x === maze.start.x && e.y === maze.start.y) &&
           !(e.x === maze.exit.x && e.y === maze.exit.y)
  );
  const blocked = new Set();
  for (let i = 0; i < doorCount; i++) {
    const at = Math.floor(solution.length * (0.35 + 0.5 * ((i + 1) / (doorCount + 1))));
    const a = solution[Math.min(at, solution.length - 2)];
    const b = solution[Math.min(at + 1, solution.length - 1)];
    if (doors.some((d) => d.a.x === a.x && d.a.y === a.y)) continue;
    // A key spot: a dead end still reachable with this door (and earlier
    // doors) locked, preferring one off the solution path.
    const trialBlocked = new Set(blocked);
    trialBlocked.add(edgeKey(a, b));
    trialBlocked.add(edgeKey(b, a));
    const reachableEnds = ends.filter(
      (e) => !keys.some((k) => k.x === e.x && k.y === e.y) &&
             solvePath(maze, maze.start, e, trialBlocked) !== null
    );
    if (reachableEnds.length === 0) continue;
    const offPath = reachableEnds.filter(
      (e) => !solution.some((s) => s.x === e.x && s.y === e.y)
    );
    const pool = offPath.length > 0 ? offPath : reachableEnds;
    const keyCell = pool[Math.floor(rand() * pool.length)];
    doors.push({ a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, open: false });
    keys.push({ x: keyCell.x, y: keyCell.y, taken: false });
    blocked.add(edgeKey(a, b));
    blocked.add(edgeKey(b, a));
  }
  return { doors, keys };
}

function placeGems(maze, count, rand, takenCells) {
  const ends = deadEnds(maze).filter(
    (e) => !takenCells.some((t) => t.x === e.x && t.y === e.y)
  );
  const gems = [];
  const shuffled = ends.sort(() => rand() - 0.5);
  for (const end of shuffled) {
    if (gems.length >= count) break;
    gems.push({ x: end.x, y: end.y, taken: false });
  }
  // If dead ends run short, scatter the rest on random open cells.
  let guard = 0;
  while (gems.length < count && guard++ < 200) {
    const x = Math.floor(rand() * maze.cols);
    const y = Math.floor(rand() * maze.rows);
    if (takenCells.some((t) => t.x === x && t.y === y)) continue;
    if (gems.some((g) => g.x === x && g.y === y)) continue;
    gems.push({ x, y, taken: false });
  }
  return gems;
}

function placeTideChannels(maze, solution, rand) {
  // A tide channel is a shortcut edge NOT on the solution path. While the
  // tide is low it is open water; at high tide it floods shut, so a route
  // that worked a minute ago may force a long way round.
  const channels = [];
  const onSolution = new Set(solution.map((s) => s.x + "," + s.y));
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      for (const next of neighboursOf(maze, x, y)) {
        if (next.x < x || (next.x === x && next.y < y)) continue;
        if (onSolution.has(x + "," + y) && onSolution.has(next.x + "," + next.y)) continue;
        candidates.push({ a: { x, y }, b: { x: next.x, y: next.y } });
      }
    }
  }
  const shuffled = candidates.sort(() => rand() - 0.5);
  const want = Math.min(4, shuffled.length);
  for (let i = 0; i < want; i++) {
    channels.push({ a: shuffled[i].a, b: shuffled[i].b, phase: rand() });
  }
  return channels;
}

export function generateMaze(level, seed) {
  const spec = levelSpec(level);
  const rand = makeSeededRandom(seed);
  const cells = [];
  for (let y = 0; y < spec.rows; y++) {
    const row = [];
    for (let x = 0; x < spec.cols; x++) row.push(emptyCell(x, y));
    cells.push(row);
  }
  carvePerfectMaze(cells, spec.cols, spec.rows, rand);
  braidLoops(cells, spec.cols, spec.rows, rand, spec.braid);

  const maze = {
    spec,
    cols: spec.cols,
    rows: spec.rows,
    cells,
    start: { x: 0, y: spec.rows - 1 },
    exit: { x: spec.cols - 1, y: 0 },
    doors: [],
    keys: [],
    gems: [],
    tideChannels: [],
  };
  // Exit: the farthest reachable cell from the start, biased to the far side.
  const { cell: far } = farthestCell(maze, maze.start);
  maze.exit = { x: far.x, y: far.y };

  const solution = solvePath(maze, maze.start, maze.exit) || [];
  const { doors, keys } = placeDoorsAndKeys(maze, solution, spec.doors, rand);
  maze.doors = doors;
  maze.keys = keys;
  const reserved = [maze.start, maze.exit, ...keys];
  maze.gems = placeGems(maze, spec.gems, rand, reserved);
  maze.tideChannels = placeTideChannels(maze, solution, rand);
  maze.solutionLength = solution.length;
  return maze;
}

export function doorBetween(maze, a, b) {
  return maze.doors.find(
    (d) =>
      (d.a.x === a.x && d.a.y === a.y && d.b.x === b.x && d.b.y === b.y) ||
      (d.a.x === b.x && d.a.y === b.y && d.b.x === a.x && d.b.y === a.y)
  );
}

export function tideChannelBetween(maze, a, b) {
  return maze.tideChannels.find(
    (c) =>
      (c.a.x === a.x && c.a.y === a.y && c.b.x === b.x && c.b.y === b.y) ||
      (c.a.x === b.x && c.a.y === b.y && c.b.x === a.x && c.b.y === a.y)
  );
}
