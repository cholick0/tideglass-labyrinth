// renderer.js — drawing the dawn sea, the glass maze and the golden gate.
//
// Everything is canvas vector art, no images: a sunrise gradient over water,
// translucent teal glass walls with a bright rim light, pale walkway tiles
// that brighten where the courier has walked, brass tide-doors, dawn-gems,
// chalk marks, and the one unmistakable thing on screen — the golden EXIT
// gate, glowing, labelled, and always the warmest color in the frame.

import { roundRect, star } from "./minimap.js";
import { formatClock } from "./hud.js";

export const VIEW = { width: 1280, height: 720, hudHeight: 64 };
export const MAZE_BOX = { x: 26, y: 86, w: 928, h: 608 };
export const CHART_BOX = { x: 982, y: 118, w: 272, h: 330 };

export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_BOX.w / maze.cols, MAZE_BOX.h / maze.rows);
  const originX = MAZE_BOX.x + (MAZE_BOX.w - cell * maze.cols) / 2;
  const originY = MAZE_BOX.y + (MAZE_BOX.h - cell * maze.rows) / 2;
  return { cell, originX, originY };
}

export function cellCenter(geo, cx, cy) {
  return {
    x: geo.originX + (cx + 0.5) * geo.cell,
    y: geo.originY + (cy + 0.5) * geo.cell,
  };
}

export function pixelToCell(geo, maze, px, py) {
  const cx = Math.floor((px - geo.originX) / geo.cell);
  const cy = Math.floor((py - geo.originY) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return null;
  return { x: cx, y: cy };
}

export function drawSeaAndSky(ctx, timeSeconds) {
  const { width, height } = VIEW;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#f7c98b");
  sky.addColorStop(0.22, "#e8907c");
  sky.addColorStop(0.42, "#5e7fa6");
  sky.addColorStop(0.62, "#14506b");
  sky.addColorStop(1, "#07303f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // The rising sun, low over the water.
  const sunX = width * 0.78;
  const sunY = 150;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  glow.addColorStop(0, "rgba(255, 236, 180, 0.95)");
  glow.addColorStop(0.25, "rgba(255, 196, 110, 0.55)");
  glow.addColorStop(1, "rgba(255, 180, 90, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Drifting sparkle on the water: deterministic pseudo-random glints.
  ctx.fillStyle = "rgba(255, 240, 200, 0.5)";
  for (let i = 0; i < 90; i++) {
    const seed = i * 137.5;
    const gx = (seed * 7.13) % width;
    const gy = 300 + ((seed * 3.71) % 400);
    const twinkle = 0.5 + 0.5 * Math.sin(timeSeconds * 2 + i * 1.7);
    ctx.globalAlpha = 0.12 + twinkle * 0.3;
    ctx.fillRect(gx, gy, 10 + twinkle * 14, 2);
  }
  ctx.globalAlpha = 1;
}

export function drawMazeFloor(ctx, maze, player, geo) {
  const visited = new Set(player.trail.map((t) => t.x + "," + t.y));
  // Glass platform under the whole labyrinth.
  ctx.save();
  roundRect(
    ctx,
    geo.originX - 12, geo.originY - 12,
    geo.cell * maze.cols + 24, geo.cell * maze.rows + 24, 16
  );
  ctx.fillStyle = "rgba(8, 74, 92, 0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(160, 240, 225, 0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = geo.originX + x * geo.cell;
      const py = geo.originY + y * geo.cell;
      const seen = visited.has(x + "," + y);
      ctx.fillStyle = seen
        ? "rgba(94, 205, 190, 0.55)"
        : (x + y) % 2 === 0
          ? "rgba(38, 128, 150, 0.42)"
          : "rgba(30, 110, 134, 0.42)";
      ctx.fillRect(px + 1, py + 1, geo.cell - 2, geo.cell - 2);
    }
  }

  // The walked trail as a soft ribbon of foam.
  if (player.trail.length > 1) {
    ctx.strokeStyle = "rgba(230, 255, 248, 0.35)";
    ctx.lineWidth = geo.cell * 0.34;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    player.trail.forEach((cellPos, i) => {
      const c = cellCenter(geo, cellPos.x, cellPos.y);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
  }
  ctx.restore();
}

export function drawGlassWalls(ctx, maze, geo) {
  ctx.save();
  ctx.lineCap = "round";
  const segments = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const cell = maze.cells[y][x];
      const px = geo.originX + x * geo.cell;
      const py = geo.originY + y * geo.cell;
      if (cell.walls.n) segments.push([px, py, px + geo.cell, py]);
      if (cell.walls.w) segments.push([px, py, px, py + geo.cell]);
      if (y === maze.rows - 1 && cell.walls.s)
        segments.push([px, py + geo.cell, px + geo.cell, py + geo.cell]);
      if (x === maze.cols - 1 && cell.walls.e)
        segments.push([px + geo.cell, py, px + geo.cell, py + geo.cell]);
    }
  }
  // Deep glass body, then a bright rim so walls read instantly.
  for (const pass of [
    { color: "rgba(10, 90, 110, 0.95)", width: Math.max(5, geo.cell * 0.2) },
    { color: "#37c8b4", width: Math.max(3, geo.cell * 0.12) },
    { color: "rgba(220, 255, 248, 0.9)", width: Math.max(1.2, geo.cell * 0.045) },
  ]) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStartFlag(ctx, maze, geo) {
  const c = cellCenter(geo, maze.start.x, maze.start.y);
  ctx.save();
  ctx.strokeStyle = "#eafffa";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(c.x - geo.cell * 0.22, c.y + geo.cell * 0.3);
  ctx.lineTo(c.x - geo.cell * 0.22, c.y - geo.cell * 0.32);
  ctx.stroke();
  ctx.fillStyle = "#ff8a5c";
  ctx.beginPath();
  ctx.moveTo(c.x - geo.cell * 0.22, c.y - geo.cell * 0.32);
  ctx.lineTo(c.x + geo.cell * 0.18, c.y - geo.cell * 0.2);
  ctx.lineTo(c.x - geo.cell * 0.22, c.y - geo.cell * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(234, 255, 250, 0.95)";
  ctx.font = "bold " + Math.max(10, geo.cell * 0.3) + "px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("START", c.x - geo.cell * 0.12, c.y + geo.cell * 0.42);
  ctx.restore();
}

export function drawExitGate(ctx, maze, geo, timeSeconds) {
  const c = cellCenter(geo, maze.exit.x, maze.exit.y);
  const cell = geo.cell;
  const pulse = 0.5 + 0.5 * Math.sin(timeSeconds * 3.2);
  ctx.save();
  // Halo so the way out is the first thing the eye finds.
  const halo = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, cell * 1.5);
  halo.addColorStop(0, "rgba(255, 211, 77," + (0.55 + pulse * 0.3) + ")");
  halo.addColorStop(1, "rgba(255, 211, 77, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(c.x - cell * 1.6, c.y - cell * 1.6, cell * 3.2, cell * 3.2);

  // Golden arch.
  ctx.strokeStyle = "#ffb52e";
  ctx.lineWidth = Math.max(4, cell * 0.14);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(c.x - cell * 0.34, c.y + cell * 0.42);
  ctx.lineTo(c.x - cell * 0.34, c.y - cell * 0.05);
  ctx.quadraticCurveTo(c.x, c.y - cell * 0.52, c.x + cell * 0.34, c.y - cell * 0.05);
  ctx.lineTo(c.x + cell * 0.34, c.y + cell * 0.42);
  ctx.stroke();
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.stroke();

  // Star finial + EXIT label plate.
  ctx.fillStyle = "#ffd34d";
  star(ctx, c.x, c.y - cell * 0.34, cell * 0.2);
  ctx.fill();
  const labelW = Math.max(52, cell * 1.15);
  roundRect(ctx, c.x - labelW / 2, c.y + cell * 0.12, labelW, Math.max(20, cell * 0.42), 6);
  ctx.fillStyle = "#8a5a00";
  ctx.fill();
  ctx.strokeStyle = "#ffd34d";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  ctx.font = "bold " + Math.max(14, cell * 0.34) + "px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", c.x, c.y + cell * 0.12 + Math.max(15, cell * 0.33));
  ctx.restore();
}

export function drawDoorsKeysGems(ctx, maze, geo, timeSeconds) {
  ctx.save();
  for (const door of maze.doors) {
    if (door.open) continue;
    const a = cellCenter(geo, door.a.x, door.a.y);
    const b = cellCenter(geo, door.b.x, door.b.y);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const vertical = door.a.x !== door.b.x;
    const len = geo.cell * 0.92;
    // Brass bars across the passage.
    ctx.strokeStyle = "#c98a2d";
    ctx.lineWidth = Math.max(4, geo.cell * 0.13);
    ctx.lineCap = "round";
    ctx.beginPath();
    if (vertical) { ctx.moveTo(mx, my - len / 2); ctx.lineTo(mx, my + len / 2); }
    else { ctx.moveTo(mx - len / 2, my); ctx.lineTo(mx + len / 2, my); }
    ctx.stroke();
    ctx.strokeStyle = "#8a5a00";
    ctx.lineWidth = Math.max(1.5, geo.cell * 0.05);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      if (vertical) { ctx.moveTo(mx - 5, my + i * len * 0.3); ctx.lineTo(mx + 5, my + i * len * 0.3); }
      else { ctx.moveTo(mx + i * len * 0.3, my - 5); ctx.lineTo(mx + i * len * 0.3, my + 5); }
      ctx.stroke();
    }
    // Padlock.
    ctx.fillStyle = "#ffb52e";
    roundRect(ctx, mx - 9, my - 6, 18, 15, 3);
    ctx.fill();
    ctx.strokeStyle = "#8a5a00";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(mx, my - 6, 6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#5c3d00";
    ctx.beginPath();
    ctx.arc(mx, my + 1, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const key of maze.keys) {
    if (key.taken) continue;
    const c = cellCenter(geo, key.x, key.y);
    const bob = Math.sin(timeSeconds * 3 + key.x) * 2.5;
    drawBrassKey(ctx, c.x, c.y + bob, geo.cell * 0.34);
  }

  for (const gem of maze.gems) {
    if (gem.taken) continue;
    const c = cellCenter(geo, gem.x, gem.y);
    const bob = Math.sin(timeSeconds * 2.6 + gem.x * 1.3 + gem.y) * 2;
    drawDawnGem(ctx, c.x, c.y + bob, geo.cell * 0.3);
  }
  ctx.restore();
}

export function drawBrassKey(ctx, cx, cy, size) {
  ctx.save();
  ctx.strokeStyle = "#ffca7a";
  ctx.lineWidth = Math.max(2.5, size * 0.22);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx - size * 0.45, cy, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.1, cy);
  ctx.lineTo(cx + size * 0.85, cy);
  ctx.moveTo(cx + size * 0.55, cy);
  ctx.lineTo(cx + size * 0.55, cy + size * 0.4);
  ctx.moveTo(cx + size * 0.85, cy);
  ctx.lineTo(cx + size * 0.85, cy + size * 0.5);
  ctx.stroke();
  ctx.restore();
}

export function drawDawnGem(ctx, cx, cy, size) {
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 1.8);
  glow.addColorStop(0, "rgba(125, 240, 200, 0.55)");
  glow.addColorStop(1, "rgba(125, 240, 200, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - size * 2, cy - size * 2, size * 4, size * 4);
  ctx.fillStyle = "#3fe0b0";
  ctx.strokeStyle = "#d8fff2";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size * 0.72, cy - size * 0.15);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size * 0.72, cy - size * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size * 0.72, cy - size * 0.15);
  ctx.lineTo(cx - size * 0.72, cy - size * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawTideChannels(ctx, maze, geo, tide, timeSeconds) {
  ctx.save();
  for (const channel of maze.tideChannels) {
    const a = cellCenter(geo, channel.a.x, channel.a.y);
    const b = cellCenter(geo, channel.b.x, channel.b.y);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const vertical = channel.a.x !== channel.b.x;
    const flood = tide.channelFloodAmount(channel);
    const len = geo.cell * 0.96;
    const thick = geo.cell * (0.3 + flood * 0.5);
    // The channel bed: pale when open, deep blue when flooded shut.
    ctx.fillStyle = flood > 0.6
      ? "rgba(18, 84, 160, 0.92)"
      : "rgba(140, 220, 235," + (0.35 + flood * 0.4) + ")";
    if (vertical) ctx.fillRect(mx - thick / 2, my - len / 2, thick, len);
    else ctx.fillRect(mx - len / 2, my - thick / 2, len, thick);
    // Foam chevrons show the current direction.
    ctx.strokeStyle = flood > 0.6 ? "#bfe3ff" : "rgba(234, 255, 250, 0.8)";
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      const off = i * geo.cell * 0.3 + Math.sin(timeSeconds * 4 + i) * 2;
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(mx - 7, my + off - 4);
        ctx.lineTo(mx, my + off + 4);
        ctx.lineTo(mx + 7, my + off - 4);
      } else {
        ctx.moveTo(mx + off - 4, my - 7);
        ctx.lineTo(mx + off + 4, my);
        ctx.lineTo(mx + off - 4, my + 7);
      }
      ctx.stroke();
    }
    if (flood > 0.6) {
      ctx.fillStyle = "#dff1ff";
      ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      // Keep the label inside the maze platform even at the edges.
      const labelX = Math.max(geo.originX + 34, Math.min(mx, geo.originX + geo.cell * maze.cols - 34));
      const labelY = Math.max(geo.originY + 14, my - len / 2 - 4);
      ctx.fillText("FLOODED", labelX, labelY);
    }
  }
  ctx.restore();
}

export function drawChalkMarks(ctx, marks, geo) {
  ctx.save();
  ctx.strokeStyle = "#fff7d6";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  for (const mark of marks) {
    const c = cellCenter(geo, mark.x, mark.y);
    const r = geo.cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(c.x - r, c.y - r);
    ctx.lineTo(c.x + r, c.y + r);
    ctx.moveTo(c.x + r, c.y - r);
    ctx.lineTo(c.x - r, c.y + r);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCompassPulse(ctx, maze, player, geo, pulse) {
  if (!pulse.active) return;
  const c = cellCenter(geo, player.x, player.y);
  const exit = cellCenter(geo, maze.exit.x, maze.exit.y);
  ctx.save();
  // Expanding ring.
  ctx.strokeStyle = "rgba(255, 211, 77," + Math.max(0, 0.85 - pulse.radius * 0.09) + ")";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c.x, c.y, pulse.radius * geo.cell, 0, Math.PI * 2);
  ctx.stroke();
  // Golden arrow toward the exit while the pulse lasts.
  const angle = Math.atan2(exit.y - c.y, exit.x - c.x);
  const dist = geo.cell * 1.15;
  const ax = c.x + Math.cos(angle) * dist;
  const ay = c.y + Math.sin(angle) * dist;
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = "#ffd34d";
  ctx.strokeStyle = "#8a5a00";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-10, -13);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCourier(ctx, player, geo, timeSeconds) {
  const c = cellCenter(geo, player.x, player.y);
  const s = geo.cell * 1.12; // a touch larger than a cell so the courier pops
  const bob = player.moving ? Math.abs(Math.sin(timeSeconds * 11)) * s * 0.07 : Math.sin(timeSeconds * 2.4) * 1.5;
  ctx.save();
  // Shadow on the glass.
  ctx.fillStyle = "rgba(3, 30, 40, 0.4)";
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + s * 0.34, s * 0.3, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wake while dashing.
  if (player.dashing && player.moving) {
    ctx.strokeStyle = "rgba(230, 255, 248, 0.7)";
    ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(
        c.x - player.facing.x * i * s * 0.28,
        c.y - player.facing.y * i * s * 0.28,
        s * 0.16 * i, 0, Math.PI * 2
      );
      ctx.stroke();
    }
  }
  // Body: teal courier coat.
  ctx.fillStyle = "#0e7c86";
  roundRect(ctx, c.x - s * 0.24, c.y - s * 0.08 - bob, s * 0.48, s * 0.46, s * 0.16);
  ctx.fill();
  ctx.strokeStyle = "#eafffa";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Satchel with the dawn letters.
  ctx.fillStyle = "#c98a2d";
  roundRect(ctx, c.x + s * 0.1, c.y + s * 0.08 - bob, s * 0.26, s * 0.22, 4);
  ctx.fill();
  ctx.fillStyle = "#fff3cf";
  ctx.fillRect(c.x + s * 0.15, c.y + s * 0.02 - bob, s * 0.16, s * 0.1);
  // Head + cap.
  ctx.fillStyle = "#ffd9b3";
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.28 - bob, s * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff8a5c";
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.33 - bob, s * 0.22, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(c.x - s * 0.22, c.y - s * 0.36 - bob, s * 0.44, s * 0.07);
  // Scarf streaming behind, opposite the facing direction.
  const fx = player.facing.x;
  const fy = player.facing.y;
  ctx.strokeStyle = "#ffd34d";
  ctx.lineWidth = Math.max(3, s * 0.11);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(c.x - fx * s * 0.1, c.y - s * 0.14 - bob);
  ctx.quadraticCurveTo(
    c.x - fx * s * 0.45, c.y - fy * s * 0.3 - s * 0.1 - bob + Math.sin(timeSeconds * 7) * 3,
    c.x - fx * s * 0.72, c.y - fy * s * 0.55 - bob + Math.sin(timeSeconds * 7 + 1) * 4
  );
  ctx.stroke();
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  ctx.save();
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function buttonRect(kind) {
  const { width } = VIEW;
  if (kind === "primary") return { x: width / 2 - 170, y: 560, w: 340, h: 58 };
  return { x: width / 2 - 170, y: 632, w: 340, h: 46 };
}

export function drawButton(ctx, rect, label, primary) {
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fillStyle = primary ? "#ffb52e" : "rgba(8, 74, 92, 0.9)";
  ctx.fill();
  ctx.strokeStyle = primary ? "#fff3cf" : "rgba(125, 227, 208, 0.7)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = primary ? "#5c3d00" : "#dff6f2";
  ctx.font = "bold 24px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 8);
  ctx.restore();
}

function dimOverlay(ctx, alpha) {
  ctx.fillStyle = "rgba(4, 26, 36," + alpha + ")";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitleScreen(ctx, level) {
  dimOverlay(ctx, 0.42);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3cf";
  ctx.font = "bold 76px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("TIDEGLASS", VIEW.width / 2, 210);
  ctx.fillStyle = "#7de3d0";
  ctx.fillText("LABYRINTH", VIEW.width / 2, 292);
  ctx.fillStyle = "#eafffa";
  ctx.font = "24px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Race the rising tide through a glass maze on the dawn sea.", VIEW.width / 2, 348);
  ctx.fillText("Find brass keys, gather dawn-gems, and reach the golden EXIT gate", VIEW.width / 2, 384);
  ctx.fillText("before the clock runs out. Your chart fills in as you walk.", VIEW.width / 2, 420);
  ctx.font = "bold 21px 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = "#bfeee4";
  ctx.fillText("WASD / arrows move   ·   Shift dash   ·   Space compass pulse   ·   Click = chalk mark", VIEW.width / 2, 478);
  ctx.fillText("Tide channels flood shut at high tide — wrong turns cost time.", VIEW.width / 2, 512);
  drawButton(ctx, buttonRect("primary"), "▶  START LEVEL " + level, true);
  ctx.restore();
}

export function drawWinScreen(ctx, result) {
  dimOverlay(ctx, 0.5);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd34d";
  ctx.font = "bold 64px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("LEVEL " + result.level + " CLEAR!", VIEW.width / 2, 200);
  ctx.fillStyle = "#eafffa";
  ctx.font = "26px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("The courier slips through the golden gate as the tide turns.", VIEW.width / 2, 252);
  const rows = [
    ["Time used", formatClock(result.timeUsed)],
    ["Time to spare", formatClock(result.timeLeft)],
    ["Steps taken", String(result.steps)],
    ["Dawn-gems", result.gemsTaken + " / " + result.gemsTotal],
    ["Level score", String(result.levelScore)],
    ["Total score", String(result.totalScore)],
  ];
  ctx.font = "bold 27px 'Segoe UI', Arial, sans-serif";
  rows.forEach(([label, value], i) => {
    const y = 318 + i * 40;
    ctx.textAlign = "right";
    ctx.fillStyle = "#8fe3d2";
    ctx.fillText(label, VIEW.width / 2 - 24, y);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(value, VIEW.width / 2 + 24, y);
  });
  drawButton(ctx, buttonRect("primary"), "▶  NEXT LEVEL " + (result.level + 1), true);
  ctx.restore();
}

export function drawLoseScreen(ctx, result) {
  dimOverlay(ctx, 0.55);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff9a8a";
  ctx.font = "bold 64px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("THE TIDE TOOK THE PATH", VIEW.width / 2, 220);
  ctx.fillStyle = "#eafffa";
  ctx.font = "26px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Out of time on level " + result.level + " after " + result.steps + " steps.", VIEW.width / 2, 282);
  ctx.fillText("The chart remembers where you walked — chalk your dead ends,", VIEW.width / 2, 326);
  ctx.fillText("save a compass pulse for the fork that fooled you, and dash the straights.", VIEW.width / 2, 362);
  ctx.font = "bold 27px 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = "#ffd34d";
  ctx.fillText("Total score: " + result.totalScore, VIEW.width / 2, 440);
  drawButton(ctx, buttonRect("primary"), "↻  RETRY LEVEL " + result.level, true);
  ctx.restore();
}

export function drawSidePanel(ctx, state) {
  // Right column under the chart: tools and legend, always readable.
  const x = 982;
  let y = 486;
  ctx.save();
  roundRect(ctx, x - 8, y - 28, 288, 216, 10);
  ctx.fillStyle = "rgba(4, 32, 44, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125, 227, 208, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#bfeee4";
  ctx.font = "bold 15px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("COURIER'S TOOLS", x, y - 6);
  ctx.font = "16px 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = "#eafffa";
  const lines = [
    "Shift — dash the straights",
    "Space — compass pulse (" + state.pulsesLeft + " left)",
    "Click maze — chalk mark ✕",
    "R — restart this level",
    "",
    "Gold gate = EXIT · brass = key/door",
    "Green gem = +150 · flooded = shut",
  ];
  lines.forEach((line, i) => ctx.fillText(line, x, y + 24 + i * 25));
  ctx.restore();
}
