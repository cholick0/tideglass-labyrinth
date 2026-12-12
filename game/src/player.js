// player.js — the dawn courier: smooth grid movement, dash, chalk, pulse.
//
// The courier glides cell to cell (positions are fractional cell coords) but
// can only cross an edge the maze allows: glass walls, locked tide-doors and
// flooded tide channels all refuse passage, each with its own feedback.

import { doorBetween, tideChannelBetween } from "./maze-generator.js";

export const BASE_SPEED_CELLS_PER_SECOND = 4.6;
export const DASH_MULTIPLIER = 1.9;

export function createPlayer(maze) {
  return {
    // Fractional position in cell coordinates; cell centers are integers.
    x: maze.start.x,
    y: maze.start.y,
    facing: { x: 1, y: 0 },
    moving: false,
    dashing: false,
    steps: 0,
    lastCell: { x: maze.start.x, y: maze.start.y },
    trail: [{ x: maze.start.x, y: maze.start.y }],
    bumpCooldown: 0,
  };
}

export function currentCell(player) {
  return { x: Math.round(player.x), y: Math.round(player.y) };
}

export function edgePassable(maze, from, to, tide, keysHeld) {
  // Returns { ok, reason } — reason names what refused: wall, door, tide.
  const cell = maze.cells[from.y][from.x];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const wallName = dx === 1 ? "e" : dx === -1 ? "w" : dy === 1 ? "s" : "n";
  if (cell.walls[wallName]) return { ok: false, reason: "wall" };
  const door = doorBetween(maze, from, to);
  if (door && !door.open) {
    return keysHeld > 0
      ? { ok: true, reason: "unlock", door }
      : { ok: false, reason: "locked-door", door };
  }
  const channel = tideChannelBetween(maze, from, to);
  if (channel && tide.channelFlooded(channel)) {
    return { ok: false, reason: "flooded", channel };
  }
  return { ok: true, reason: "open" };
}

export function updatePlayer(player, maze, input, tide, keysHeld, dt, events) {
  // input: { x, y } desired direction (each -1..1), dash: boolean.
  player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
  const want = pickAxis(input);
  player.moving = false;
  player.dashing = false;
  if (!want) {
    settleToCenter(player, dt);
    return;
  }
  player.facing = want;

  // Grid-smooth movement: first glide to the center line of travel, then
  // advance along the axis, so corners feel rounded instead of sticky.
  const speed = BASE_SPEED_CELLS_PER_SECOND * (input.dash ? DASH_MULTIPLIER : 1);
  player.dashing = Boolean(input.dash);
  const cell = currentCell(player);

  if (want.x !== 0) {
    player.y = approach(player.y, cell.y, speed * dt);
    if (Math.abs(player.y - cell.y) < 0.02) {
      advanceAxis(player, maze, want, tide, keysHeld, speed, dt, events);
    }
  } else {
    player.x = approach(player.x, cell.x, speed * dt);
    if (Math.abs(player.x - cell.x) < 0.02) {
      advanceAxis(player, maze, want, tide, keysHeld, speed, dt, events);
    }
  }
  player.moving = true;
  recordTrail(player, events);
}

function pickAxis(input) {
  // Prefer the most recently pressed axis; main.js supplies that ordering by
  // zeroing the weaker axis. Here we just normalize diagonals away.
  if (input.x !== 0 && input.y !== 0) {
    return Math.abs(input.x) >= Math.abs(input.y)
      ? { x: Math.sign(input.x), y: 0 }
      : { x: 0, y: Math.sign(input.y) };
  }
  if (input.x !== 0) return { x: Math.sign(input.x), y: 0 };
  if (input.y !== 0) return { x: 0, y: Math.sign(input.y) };
  return null;
}

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(value + maxDelta, target);
  if (value > target) return Math.max(value - maxDelta, target);
  return value;
}

function settleToCenter(player, dt) {
  const cell = currentCell(player);
  player.x = approach(player.x, cell.x, BASE_SPEED_CELLS_PER_SECOND * dt);
  player.y = approach(player.y, cell.y, BASE_SPEED_CELLS_PER_SECOND * dt);
}

function advanceAxis(player, maze, want, tide, keysHeld, speed, dt, events) {
  const cell = currentCell(player);
  const ahead = { x: cell.x + want.x, y: cell.y + want.y };
  const atCenter =
    Math.abs(player.x - cell.x) < 0.03 && Math.abs(player.y - cell.y) < 0.03;
  const pastCenter =
    (want.x > 0 && player.x > cell.x) ||
    (want.x < 0 && player.x < cell.x) ||
    (want.y > 0 && player.y > cell.y) ||
    (want.y < 0 && player.y < cell.y);

  if (atCenter || pastCenter) {
    // About to cross into the next cell: the edge must allow it.
    const verdict = edgePassable(maze, cell, ahead, tide, keysHeld);
    if (!verdict.ok) {
      // Glide up to the glass and stop; report the refusal once in a while.
      const stopX = cell.x + want.x * 0.32;
      const stopY = cell.y + want.y * 0.32;
      player.x = approach(player.x, stopX, speed * dt);
      player.y = approach(player.y, stopY, speed * dt);
      if (player.bumpCooldown === 0) {
        events.push({ type: "blocked", reason: verdict.reason, door: verdict.door });
        player.bumpCooldown = 0.45;
      }
      return;
    }
    if (verdict.reason === "unlock") {
      events.push({ type: "unlock-door", door: verdict.door });
    }
  }
  player.x += want.x * speed * dt;
  player.y += want.y * speed * dt;
  // Never drift beyond the neighboring cell center in one frame.
  player.x = clamp(player.x, cell.x - 1, cell.x + 1);
  player.y = clamp(player.y, cell.y - 1, cell.y + 1);
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function recordTrail(player, events) {
  const cell = currentCell(player);
  if (cell.x === player.lastCell.x && cell.y === player.lastCell.y) return;
  player.lastCell = cell;
  player.steps += 1;
  const seen = player.trail.some((t) => t.x === cell.x && t.y === cell.y);
  if (!seen) player.trail.push({ x: cell.x, y: cell.y });
  events.push({ type: "entered-cell", cell });
}
