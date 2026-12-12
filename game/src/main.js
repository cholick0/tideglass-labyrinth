// main.js — Tideglass Labyrinth game loop, input and screens.
//
// You are the dawn courier crossing a glass labyrinth built over the sea.
// Reach the golden EXIT gate before the level clock runs out: detour for
// brass keys when tide-doors bar the way, gather dawn-gems for score, chalk
// the dead ends you regret, spend compass pulses wisely, and mind the tide —
// its channels flood shut at high water and a shortcut becomes a trap.

import { generateMaze, solvePath } from "./maze-generator.js";
import { createPlayer, updatePlayer, currentCell } from "./player.js";
import { createTide } from "./tide.js";
import { TideglassAudio } from "./audio.js";
import { drawHud, drawMessageBanner } from "./hud.js";
import { drawMinimap } from "./minimap.js";
import {
  VIEW, CHART_BOX, mazeGeometry, cellCenter, pixelToCell,
  drawSeaAndSky, drawMazeFloor, drawGlassWalls, drawStartFlag, drawExitGate,
  drawDoorsKeysGems, drawTideChannels, drawChalkMarks, drawCompassPulse,
  drawCourier, drawParticles, drawTitleScreen, drawWinScreen, drawLoseScreen,
  drawSidePanel, buttonRect,
} from "./renderer.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const audio = new TideglassAudio();

const PULSES_PER_LEVEL = 3;
const GEM_SCORE = 150;

const state = {
  screen: "title", // title | playing | win | lose
  level: 1,
  attempts: 0,
  totalScore: 0,
  maze: null,
  player: null,
  tide: null,
  timeLeft: 0,
  timeUsed: 0,
  keysHeld: 0,
  gemsTaken: 0,
  pulsesLeft: PULSES_PER_LEVEL,
  pulse: { active: false, radius: 0, age: 0 },
  marks: [],
  particles: [],
  banner: "",
  bannerUntil: 0,
  result: null,
  frozen: false, // screenshot staging: render, but do not tick the clock
  clock: 0,
};

function startLevel(level) {
  const seed = 4242 + level * 131 + state.attempts * 17;
  state.level = level;
  state.maze = generateMaze(level, seed);
  state.player = createPlayer(state.maze);
  state.tide = createTide(state.maze.spec.tidePeriodSeconds);
  state.timeLeft = state.maze.spec.timeLimitSeconds;
  state.timeUsed = 0;
  state.keysHeld = 0;
  state.gemsTaken = 0;
  state.pulsesLeft = PULSES_PER_LEVEL;
  state.pulse = { active: false, radius: 0, age: 0 };
  state.marks = [];
  state.particles = [];
  state.warnedLowTime = false;
  state.result = null;
  state.screen = "playing";
  showBanner(
    level === 1
      ? "Reach the golden EXIT gate before time runs out!"
      : "Level " + level + " — the labyrinth grows, the tide quickens."
  );
}

function showBanner(text, seconds = 3.2) {
  state.banner = text;
  state.bannerUntil = state.clock + seconds;
}

function burst(cellPos, color, count = 16) {
  const geo = mazeGeometry(state.maze);
  const c = cellCenter(geo, cellPos.x, cellPos.y);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 40 + Math.random() * 90;
    state.particles.push({
      x: c.x, y: c.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      size: 2 + Math.random() * 3,
      color,
      life: 0.7 + Math.random() * 0.4,
      maxLife: 1.1,
    });
  }
}

function levelScore() {
  const par = state.maze.solutionLength;
  const stepBonus = Math.max(0, par - state.player.steps) * 5;
  return Math.round(state.timeLeft) * 10 + stepBonus + state.gemsTaken * GEM_SCORE;
}

function winLevel() {
  const gained = levelScore();
  state.totalScore += gained;
  state.result = {
    level: state.level,
    timeUsed: state.timeUsed,
    timeLeft: state.timeLeft,
    steps: state.player.steps,
    gemsTaken: state.gemsTaken,
    gemsTotal: state.maze.gems.length,
    levelScore: gained,
    totalScore: state.totalScore,
  };
  state.screen = "win";
  audio.winLevel();
  burst(state.maze.exit, "#ffd34d", 42);
  burst(state.maze.exit, "#7de3d0", 26);
}

function loseLevel() {
  state.result = {
    level: state.level,
    steps: state.player.steps,
    totalScore: state.totalScore,
  };
  state.screen = "lose";
  audio.loseLevel();
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === "entered-cell") {
      audio.splashStep();
      checkPickups(event.cell);
      if (event.cell.x === state.maze.exit.x && event.cell.y === state.maze.exit.y) {
        winLevel();
      }
    } else if (event.type === "blocked") {
      if (event.reason === "locked-door") {
        audio.lockedRattle();
        showBanner("Locked tide-door — find a brass key first!");
      } else if (event.reason === "flooded") {
        audio.bumpGlass();
        showBanner("That channel is flooded shut — wait for low tide or go around.");
      } else {
        audio.bumpGlass();
      }
    } else if (event.type === "unlock-door") {
      event.door.open = true;
      state.keysHeld = Math.max(0, state.keysHeld - 1);
      audio.unlockDoor();
      showBanner("Brass key turns — the tide-door swings open!");
      burst(currentCell(state.player), "#ffca7a", 18);
    } else if (event.type === "tide-warning") {
      audio.tideWarning();
      showBanner("Tide rising — shortcut channels are flooding shut!");
    }
  }
}

function checkPickups(cell) {
  for (const gem of state.maze.gems) {
    if (!gem.taken && gem.x === cell.x && gem.y === cell.y) {
      gem.taken = true;
      state.gemsTaken += 1;
      audio.pickUpGem();
      burst(cell, "#3fe0b0", 14);
      showBanner("Dawn-gem gathered! +" + GEM_SCORE + " at the gate.", 1.8);
    }
  }
  for (const key of state.maze.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      state.keysHeld += 1;
      audio.pickUpKey();
      burst(cell, "#ffca7a", 16);
      showBanner("Brass key in hand — it opens one tide-door.", 2.4);
    }
  }
}

function fireCompassPulse() {
  if (state.screen !== "playing" || state.pulsesLeft <= 0) return;
  state.pulsesLeft -= 1;
  state.pulse = { active: true, radius: 0.4, age: 0 };
  audio.compassPulse();
  showBanner("Compass pulse — follow the golden arrow to the EXIT!", 2.2);
}

// ------------------------------------------------------------------- input
const pressedDirections = [];
const KEY_DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};
let dashHeld = false;

window.addEventListener("keydown", (event) => {
  audio.ensureStarted();
  if (KEY_DIRECTIONS[event.code]) {
    event.preventDefault();
    if (!pressedDirections.includes(event.code)) pressedDirections.push(event.code);
  }
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") dashHeld = true;
  if (event.code === "Space") {
    event.preventDefault();
    fireCompassPulse();
  }
  if (event.code === "KeyR" && state.screen === "playing") {
    state.attempts += 1;
    startLevel(state.level);
  }
  if (event.code === "Enter" || event.code === "Space") advanceScreen();
});

window.addEventListener("keyup", (event) => {
  const index = pressedDirections.indexOf(event.code);
  if (index >= 0) pressedDirections.splice(index, 1);
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") dashHeld = false;
});

function currentInput() {
  // Most recently pressed direction wins, so quick turns feel responsive.
  const code = pressedDirections[pressedDirections.length - 1];
  const dir = code ? KEY_DIRECTIONS[code] : { x: 0, y: 0 };
  return { x: dir.x, y: dir.y, dash: dashHeld };
}

function advanceScreen() {
  if (state.screen === "title") startLevel(state.level);
  else if (state.screen === "win") startLevel(state.level + 1);
  else if (state.screen === "lose") {
    state.attempts += 1;
    startLevel(state.level);
  }
}

canvas.addEventListener("pointerdown", (event) => {
  audio.ensureStarted();
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * VIEW.width;
  const py = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  if (state.screen !== "playing") {
    const button = buttonRect("primary");
    if (px >= button.x && px <= button.x + button.w &&
        py >= button.y && py <= button.y + button.h) {
      advanceScreen();
    }
    return;
  }
  // Clicking the maze drops (or lifts) a chalk mark — mouse navigation aid.
  const geo = mazeGeometry(state.maze);
  const cell = pixelToCell(geo, state.maze, px, py);
  if (!cell) return;
  const existing = state.marks.findIndex((m) => m.x === cell.x && m.y === cell.y);
  if (existing >= 0) state.marks.splice(existing, 1);
  else state.marks.push(cell);
  audio.chalkMark();
});

// -------------------------------------------------------------------- loop
let lastTimestamp = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  state.clock += dt;
  if (state.screen === "playing" && !state.frozen) update(dt);
  updateParticles(dt);
  render();
  requestAnimationFrame(frame);
}

function update(dt) {
  const events = [];
  state.tide.update(dt, events);
  updatePlayer(
    state.player, state.maze, currentInput(), state.tide,
    state.keysHeld, dt, events
  );
  handleEvents(events);
  if (state.screen !== "playing") return; // won mid-update
  state.timeUsed += dt;
  state.timeLeft -= dt;
  if (state.pulse.active) {
    state.pulse.age += dt;
    state.pulse.radius = 0.4 + state.pulse.age * 3.4;
    if (state.pulse.age > 2.4) state.pulse.active = false;
  }
  if (state.timeLeft <= 15 && !state.warnedLowTime) {
    state.warnedLowTime = true;
    audio.tideWarning();
    showBanner("Fifteen seconds — dash for the golden gate!", 2.6);
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    loseLevel();
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function render() {
  drawSeaAndSky(ctx, state.clock);
  if (!state.maze) {
    // Title over an empty dawn sea for the very first frame.
    startLevel(1);
    state.screen = "title";
  }
  const geo = mazeGeometry(state.maze);
  drawMazeFloor(ctx, state.maze, state.player, geo);
  drawTideChannels(ctx, state.maze, geo, state.tide, state.clock);
  drawGlassWalls(ctx, state.maze, geo);
  drawStartFlag(ctx, state.maze, geo);
  drawExitGate(ctx, state.maze, geo, state.clock);
  drawDoorsKeysGems(ctx, state.maze, geo, state.clock);
  drawChalkMarks(ctx, state.marks, geo);
  drawCompassPulse(ctx, state.maze, state.player, geo, state.pulse);
  drawCourier(ctx, state.player, geo, state.clock);
  drawParticles(ctx, state.particles);

  drawHud(ctx, {
    level: state.level,
    timeLeft: state.timeLeft,
    steps: state.player.steps,
    score: state.totalScore + state.gemsTaken * GEM_SCORE,
    gemsTaken: state.gemsTaken,
    gemsTotal: state.maze.gems.length,
    keysHeld: state.keysHeld,
    pulsesLeft: state.pulsesLeft,
    tide: state.tide,
  }, VIEW.width);
  drawMinimap(ctx, state.maze, state.player, state.marks, CHART_BOX, state.pulse);
  drawSidePanel(ctx, state);
  if (state.screen === "playing" && state.clock < state.bannerUntil) {
    drawMessageBanner(ctx, state.banner, VIEW.width, 76);
  }
  if (state.screen === "title") drawTitleScreen(ctx, state.level);
  if (state.screen === "win") drawWinScreen(ctx, state.result);
  if (state.screen === "lose") drawLoseScreen(ctx, state.result);
}

// ------------------------------------------------------- screenshot staging
// ?shot=cover|doors|pulse|win stages a deterministic, honest scene from the
// real game state (real maze, real trail along the solution) so screenshots
// show the game exactly as it plays. Normal play never uses this.
function stageShot(name) {
  state.frozen = true;
  const walkTrail = (fraction) => {
    const solution = solvePath(state.maze, state.maze.start, state.maze.exit);
    const upto = Math.max(2, Math.floor(solution.length * fraction));
    state.player.trail = solution.slice(0, upto);
    const here = solution[upto - 1];
    state.player.x = here.x;
    state.player.y = here.y;
    state.player.lastCell = { x: here.x, y: here.y };
    state.player.steps = upto + 9;
    // Doors behind the courier stand open; the one ahead stays locked.
    for (const door of state.maze.doors) {
      const doorIndex = solution.findIndex(
        (s) => s.x === door.a.x && s.y === door.a.y
      );
      if (doorIndex >= 0 && doorIndex < upto - 1) door.open = true;
    }
    return solution;
  };

  if (name === "cover") {
    startLevel(2);
    walkTrail(0.58);
    state.timeLeft = 72.4;
    state.timeUsed = state.maze.spec.timeLimitSeconds - 72.4;
    state.keysHeld = 1;
    state.gemsTaken = 2;
    state.maze.gems.slice(0, 2).forEach((g) => { g.taken = true; });
    state.totalScore = 850;
    state.marks = [state.player.trail[3], state.player.trail[8]];
    showBanner("Chart filling in — golden EXIT gate ahead, key in hand!", 999);
  } else if (name === "doors") {
    startLevel(4);
    walkTrail(0.34);
    state.timeLeft = 96.7;
    state.keysHeld = 0;
    state.gemsTaken = 1;
    state.totalScore = 1640;
    // High tide: channels flooded shut, gauge near the top.
    state.tide.elapsed = state.tide.periodSeconds * 0.4;
    state.tide.height = 0.9;
    state.tide.rising = true;
    showBanner("Locked tide-door ahead — detour for the brass key!", 999);
  } else if (name === "pulse") {
    startLevel(3);
    walkTrail(0.45);
    state.timeLeft = 58.2;
    state.keysHeld = 1;
    state.gemsTaken = 3;
    state.maze.gems.slice(0, 3).forEach((g) => { g.taken = true; });
    state.totalScore = 1210;
    state.pulsesLeft = 2;
    state.pulse = { active: true, radius: 3.1, age: 0.8 };
    state.marks = [
      state.player.trail[2], state.player.trail[6],
      state.player.trail[11], state.player.trail[15],
    ].filter(Boolean);
    showBanner("Compass pulse — follow the golden arrow to the EXIT!", 999);
  } else if (name === "win") {
    startLevel(2);
    walkTrail(1.0);
    state.timeLeft = 41.6;
    state.timeUsed = state.maze.spec.timeLimitSeconds - 41.6;
    state.gemsTaken = 4;
    state.totalScore = 850;
    winLevel();
  }
  state.bannerUntil = state.clock + 999;
}

const shotName = new URLSearchParams(window.location.search).get("shot");
if (shotName) {
  stageShot(shotName);
  window.__shotReady = true;
} else {
  startLevel(1);
  state.screen = "title";
}

// Small handle for scripted playtests; harmless in normal play.
window.__tideglass = { state, startLevel, fireCompassPulse };

requestAnimationFrame(frame);
