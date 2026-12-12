// hud.js — the big readable run counters: time, steps, gems, keys, tide.
//
// The run is timed and counted, and the HUD says so at a glance: a large
// countdown clock, a step counter, dawn-gems and brass keys collected,
// compass pulses left, the score so far, and a tide gauge whose water line
// warns that shortcut channels are about to flood shut.

import { roundRect } from "./minimap.js";

export function formatClock(totalSeconds) {
  const clamped = Math.max(0, totalSeconds);
  const minutes = Math.floor(clamped / 60);
  const seconds = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped * 10) % 10);
  return minutes + ":" + String(seconds).padStart(2, "0") + "." + tenths;
}

export function drawHud(ctx, state, width) {
  const barHeight = 64;
  ctx.save();
  const gradient = ctx.createLinearGradient(0, 0, 0, barHeight);
  gradient.addColorStop(0, "rgba(5, 38, 52, 0.96)");
  gradient.addColorStop(1, "rgba(7, 52, 70, 0.92)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, barHeight);
  ctx.fillStyle = "rgba(125, 227, 208, 0.6)";
  ctx.fillRect(0, barHeight - 2, width, 2);

  // Title + level.
  ctx.textAlign = "left";
  ctx.fillStyle = "#eafffa";
  ctx.font = "bold 25px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("TIDEGLASS LABYRINTH", 18, 30);
  ctx.fillStyle = "#8fe3d2";
  ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("LEVEL " + state.level + "  ·  find the golden EXIT gate", 18, 54);

  // Countdown clock — the heart of the run. Red under fifteen seconds.
  const urgent = state.timeLeft < 15;
  ctx.textAlign = "center";
  ctx.fillStyle = urgent ? "#ff7a6b" : "#ffffff";
  ctx.font = "bold 40px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(formatClock(state.timeLeft), width / 2 - 60, 44);
  ctx.fillStyle = "#8fe3d2";
  ctx.font = "bold 12px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("TIME LEFT", width / 2 - 60, 60);

  drawCounter(ctx, width / 2 + 60, "STEPS", String(state.steps), "#ffffff");
  drawCounter(ctx, width / 2 + 150, "SCORE", String(state.score), "#ffd34d");
  drawCounter(
    ctx, width / 2 + 245, "GEMS",
    state.gemsTaken + "/" + state.gemsTotal, "#7df0c8"
  );
  drawCounter(ctx, width / 2 + 330, "KEYS", String(state.keysHeld), "#ffca7a");
  drawCounter(ctx, width / 2 + 410, "PULSES", String(state.pulsesLeft), "#a8c8ff");

  drawTideGauge(ctx, width - 128, 8, 110, 48, state.tide);
  ctx.restore();
}

function drawCounter(ctx, centerX, label, value, color) {
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.font = "bold 30px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(value, centerX, 38);
  ctx.fillStyle = "#8fe3d2";
  ctx.font = "bold 12px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(label, centerX, 58);
}

function drawTideGauge(ctx, x, y, w, h, tide) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = "rgba(4, 32, 44, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125, 227, 208, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Water inside the gauge.
  const waterH = (h - 22) * tide.height;
  ctx.fillStyle = tide.height > 0.65 ? "#2f7fd0" : "#2e9db8";
  ctx.fillRect(x + 4, y + h - 4 - waterH, w - 8, waterH);
  ctx.fillStyle = "#dff6f2";
  ctx.font = "bold 12px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(tide.label(), x + w / 2, y + 15);
  ctx.restore();
}

export function drawMessageBanner(ctx, text, width, y) {
  if (!text) return;
  ctx.save();
  ctx.font = "bold 21px 'Segoe UI', Arial, sans-serif";
  const w = ctx.measureText(text).width + 44;
  roundRect(ctx, (width - w) / 2, y, w, 40, 20);
  ctx.fillStyle = "rgba(4, 32, 44, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 211, 77, 0.8)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  ctx.textAlign = "center";
  ctx.fillText(text, width / 2, y + 27);
  ctx.restore();
}
