// minimap.js — the chart in the corner that fills in as you walk.
//
// The chart only inks cells the courier has actually visited (plus a faint
// glimpse of their neighbours), so it is a memory of the run, not a cheat
// sheet. The golden EXIT is always charted — the way out is worth finding,
// and knowing where it sits is what makes a wrong turn feel wrong.

export function chartedCells(maze, player) {
  const charted = new Set();
  for (const cell of player.trail) {
    charted.add(cell.x + "," + cell.y);
  }
  return charted;
}

export function drawMinimap(ctx, maze, player, marks, box, pulse) {
  const { x, y, w, h } = box;
  const cellW = w / maze.cols;
  const cellH = h / maze.rows;
  const cell = Math.min(cellW, cellH);
  const originX = x + (w - cell * maze.cols) / 2;
  const originY = y + (h - cell * maze.rows) / 2;

  // Parchment-glass panel.
  ctx.save();
  roundRect(ctx, x - 8, y - 26, w + 16, h + 36, 10);
  ctx.fillStyle = "rgba(4, 32, 44, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125, 227, 208, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#bfeee4";
  ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("CHART — fills as you walk", x, y - 9);

  // Uncharted sea.
  ctx.fillStyle = "rgba(10, 62, 84, 0.9)";
  ctx.fillRect(originX, originY, cell * maze.cols, cell * maze.rows);

  const charted = chartedCells(maze, player);
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const px = originX + cx * cell;
      const py = originY + cy * cell;
      if (charted.has(cx + "," + cy)) {
        ctx.fillStyle = "#2e8f86";
        ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        drawChartWalls(ctx, maze.cells[cy][cx], px, py, cell);
      }
    }
  }

  // Chalk marks the player dropped with the mouse.
  ctx.fillStyle = "#fff7d6";
  for (const mark of marks) {
    const px = originX + (mark.x + 0.5) * cell;
    const py = originY + (mark.y + 0.5) * cell;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2, cell * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }

  // The exit is always charted, in gold.
  const exitX = originX + (maze.exit.x + 0.5) * cell;
  const exitY = originY + (maze.exit.y + 0.5) * cell;
  ctx.fillStyle = "#ffd34d";
  star(ctx, exitX, exitY, Math.max(4, cell * 0.42));
  ctx.fill();
  ctx.strokeStyle = "#8a5a00";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Compass pulse ring, when active.
  if (pulse && pulse.active) {
    const px = originX + (player.x + 0.5) * cell;
    const py = originY + (player.y + 0.5) * cell;
    ctx.strokeStyle = "rgba(255, 211, 77, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, pulse.radius * cell, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The courier.
  const px = originX + (player.x + 0.5) * cell;
  const py = originY + (player.y + 0.5) * cell;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3, cell * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0b3a4a";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawChartWalls(ctx, cellData, px, py, cell) {
  ctx.strokeStyle = "rgba(220, 255, 248, 0.85)";
  ctx.lineWidth = Math.max(1, cell * 0.14);
  ctx.beginPath();
  if (cellData.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
  if (cellData.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  if (cellData.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
  if (cellData.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
  ctx.stroke();
}

export function star(ctx, cx, cy, radius) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
