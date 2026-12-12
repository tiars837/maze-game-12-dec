// Run state for Emberwick: one lantern, one cartographer, deepening mazes.
// Oil is health, light and score at once — every wrong turn is paid for in
// it, which is what makes the map worth drawing as you go.
import { makeRng } from "./rng.js";
import { buildDepth } from "./maze.js";

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TILE = 84;

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}

export function oilDrainPerSecond(level, sprinting) {
  const base = 0.42 + level * 0.055;
  return sprinting ? base * 2.3 : base;
}

// Lantern reach in cells: generous with a full flask, a candle's sigh at zero.
export function lightRadius(oil) {
  return 1.15 + 3.1 * Math.pow(Math.max(0, oil) / 100, 0.62);
}

export function loadBest() {
  try {
    const raw = window.localStorage.getItem("emberwick-best");
    return raw ? JSON.parse(raw) : { score: 0, depth: 0 };
  } catch (err) {
    return { score: 0, depth: 0 };
  }
}

export function saveBest(best) {
  try {
    window.localStorage.setItem("emberwick-best", JSON.stringify(best));
  } catch (err) {
    // A hosted page may refuse storage; the run still counts without it.
  }
}

export class Run {
  constructor(seedText) {
    this.seedText = seedText;
    this.level = 1;
    this.score = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.gemsBanked = 0;
    this.screen = "title"; // title | playing | tally | over
    this.paused = false;
    this.best = loadBest();
    this.tally = null;
    this.startDepth(1);
  }

  startDepth(level) {
    this.level = level;
    const rng = makeRng(this.seedText + "-depth-" + level);
    this.depth = buildDepth(rng, level);
    this.player = {
      x: this.depth.start.x + 0.5,
      y: this.depth.start.y + 0.5,
      vx: 0,
      vy: 0,
      facing: 1,
      walkPhase: 0,
      moving: false,
      sprinting: false,
      cellX: this.depth.start.x,
      cellY: this.depth.start.y,
    };
    this.checkpoint = { x: this.depth.start.x, y: this.depth.start.y };
    this.oil = Math.min(100, 78 + level * 4);
    this.keysHeld = 0;
    this.gemsGot = 0;
    this.steps = 0;
    this.levelTime = 0;
    this.explored = new Set();
    this.seenExit = false;
    this.chalk = [];
    this.compassUntil = -1;
    this.particles = [];
    this.toasts = [];
    this.shake = 0;
    this.caughtFlash = 0;
    this.doorGlow = 0;
    this.objective = this.depth.gates.length > 0 ? "Find the brass key" : "Reach the gilded door";
    this.exploreAround(this.player.x, this.player.y, lightRadius(this.oil));
  }

  // The map fills where lantern light has actually fallen.
  exploreAround(px, py, radius) {
    const r = Math.ceil(radius);
    const cx = Math.floor(px);
    const cy = Math.floor(py);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= this.depth.cols || y >= this.depth.rows) continue;
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
        if (d <= radius + 0.35) this.explored.add(x + "," + y);
      }
    }
    if (this.explored.has(this.depth.exit.x + "," + this.depth.exit.y)) this.seenExit = true;
  }

  exploredShare() {
    return this.explored.size / (this.depth.cols * this.depth.rows);
  }

  toast(text, color) {
    this.toasts.push({ text, color: color || "#f2d492", born: performance.now() / 1000 });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  burst(x, y, count, color, speed, life, size) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * (speed || 1.6);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 0.4,
        born: performance.now() / 1000,
        life: (life || 0.7) * (0.6 + Math.random() * 0.7),
        color,
        size: (size || 3) * (0.6 + Math.random() * 0.8),
      });
    }
  }

  // Score a finished depth: gems and leftover oil pay, beating par pays more.
  finishDepth() {
    const timeBonus = Math.max(0, Math.round((this.depth.par - this.levelTime) * 6));
    const oilBonus = Math.round(this.oil * 2);
    const gemBonus = this.gemsGot * 120;
    const depthBonus = 300 + this.level * 150;
    const gained = depthBonus + gemBonus + oilBonus + timeBonus;
    this.score += gained;
    this.gemsBanked += this.gemsGot;
    this.tally = {
      level: this.level,
      time: this.levelTime,
      par: this.depth.par,
      steps: this.steps,
      gems: this.gemsGot,
      gemsTotal: this.depth.gems.length,
      explored: this.exploredShare(),
      depthBonus, gemBonus, oilBonus, timeBonus, gained,
      score: this.score,
    };
    this.screen = "tally";
    return this.tally;
  }

  gameOver(reason) {
    this.overReason = reason;
    this.screen = "over";
    if (this.score > this.best.score) {
      this.best = { score: this.score, depth: this.level };
      saveBest(this.best);
    }
  }
}
