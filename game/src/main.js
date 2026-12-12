// Emberwick's engine room: the loop, lantern-lit movement with wall sliding,
// wardens that patrol and hunt by sight and sprint-noise, and the small
// economy of keys, gems, oil and chalk that makes a wrong turn cost — or pay.
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";
import { Run, VIEW_W, VIEW_H, oilDrainPerSecond, lightRadius } from "./state.js";
import { WALL_N, WALL_E, WALL_S, WALL_W, edgeKey, findPath } from "./maze.js";
import { drawWorld, drawHud } from "./render.js";
import { drawMinimap } from "./minimap.js";
import { drawTitle, drawTally, drawGameOver, drawPaused } from "./screens.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = new Input(canvas);
const sound = new SoundBank();
input.onFirstGesture = () => {
  sound.wake();
  sound.startAmbient();
};

const params = new URLSearchParams(window.location.search);
const still = params.has("still");
let run = new Run("emberwick-" + Math.floor(Math.random() * 1e9));
let invulnerableUntil = 0;
let stepDistance = 0;
let lockedToastAt = -10;
let chaseRepathAt = 0;

function closedGateEdges() {
  const blocked = new Set();
  for (const gate of run.depth.gates) {
    if (!gate.open) blocked.add(edgeKey(gate.ax, gate.ay, gate.bx, gate.by));
  }
  return blocked;
}

// Wall segments near a point, as axis-aligned boxes the runner slides along.
function wallBoxesAround(px, py) {
  const depth = run.depth;
  const boxes = [];
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  const half = 0.105;
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= depth.cols || y >= depth.rows) continue;
      const walls = depth.walls[y * depth.cols + x];
      if (walls & WALL_N) boxes.push({ x0: x - half, y0: y - half, x1: x + 1 + half, y1: y + half });
      if (walls & WALL_S) boxes.push({ x0: x - half, y0: y + 1 - half, x1: x + 1 + half, y1: y + 1 + half });
      if (walls & WALL_W) boxes.push({ x0: x - half, y0: y - half, x1: x + half, y1: y + 1 + half });
      if (walls & WALL_E) boxes.push({ x0: x + 1 - half, y0: y - half, x1: x + 1 + half, y1: y + 1 + half });
    }
  }
  for (const gate of depth.gates) {
    if (gate.open) continue;
    if (gate.ax !== gate.bx) {
      const ex = Math.max(gate.ax, gate.bx);
      boxes.push({ x0: ex - 0.09, y0: gate.ay, x1: ex + 0.09, y1: gate.ay + 1 });
    } else {
      const ey = Math.max(gate.ay, gate.by);
      boxes.push({ x0: gate.ax, y0: ey - 0.09, x1: gate.ax + 1, y1: ey + 0.09 });
    }
  }
  return boxes;
}

function movePlayer(dt, now) {
  const p = run.player;
  const axis = input.axis();
  const sprinting = input.sprinting() && (axis.x !== 0 || axis.y !== 0);
  const speed = sprinting ? 5.5 : 3.7;
  const blend = 1 - Math.exp(-dt * 11);
  p.vx += (axis.x * speed - p.vx) * blend;
  p.vy += (axis.y * speed - p.vy) * blend;
  p.sprinting = sprinting;
  p.moving = Math.hypot(p.vx, p.vy) > 0.35;
  if (axis.x !== 0) p.facing = axis.x > 0 ? 1 : -1;
  if (p.moving) {
    p.walkPhase += dt * (sprinting ? 13 : 9.5);
    stepDistance += Math.hypot(p.vx, p.vy) * dt;
    if (stepDistance > (sprinting ? 0.58 : 0.44)) {
      stepDistance = 0;
      sound.step(sprinting);
    }
  }
  const radius = 0.3;
  const beforeX = p.x;
  const beforeY = p.y;
  p.x += p.vx * dt;
  for (const box of wallBoxesAround(p.x, p.y)) {
    const nearX = Math.max(box.x0, Math.min(box.x1, p.x));
    const nearY = Math.max(box.y0, Math.min(box.y1, p.y));
    if (Math.hypot(p.x - nearX, p.y - nearY) < radius && p.y > box.y0 - radius && p.y < box.y1 + radius) {
      p.x = p.vx > 0 ? Math.min(p.x, box.x0 - radius) : Math.max(p.x, box.x1 + radius);
      if (Math.abs(p.vx) > 2.6) sound.bump();
      p.vx = 0;
    }
  }
  p.y += p.vy * dt;
  for (const box of wallBoxesAround(p.x, p.y)) {
    const nearX = Math.max(box.x0, Math.min(box.x1, p.x));
    const nearY = Math.max(box.y0, Math.min(box.y1, p.y));
    if (Math.hypot(p.x - nearX, p.y - nearY) < radius && p.x > box.x0 - radius && p.x < box.x1 + radius) {
      p.y = p.vy > 0 ? Math.min(p.y, box.y0 - radius) : Math.max(p.y, box.y1 + radius);
      if (Math.abs(p.vy) > 2.6) sound.bump();
      p.vy = 0;
    }
  }
  p.x = Math.max(radius, Math.min(run.depth.cols - radius, p.x));
  p.y = Math.max(radius, Math.min(run.depth.rows - radius, p.y));
  const cellX = Math.floor(p.x);
  const cellY = Math.floor(p.y);
  if (cellX !== p.cellX || cellY !== p.cellY) {
    p.cellX = cellX;
    p.cellY = cellY;
    run.steps++;
    run.totalSteps++;
  }
  return Math.hypot(p.x - beforeX, p.y - beforeY);
}

function lineOfSight(x0, y0, x1, y1) {
  const depth = run.depth;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(2, Math.ceil(dist / 0.07));
  let prevX = Math.floor(x0);
  let prevY = Math.floor(y0);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.floor(x0 + (x1 - x0) * t);
    const cy = Math.floor(y0 + (y1 - y0) * t);
    if (cx === prevX && cy === prevY) continue;
    if (Math.abs(cx - prevX) + Math.abs(cy - prevY) > 1) return false;
    const walls = depth.walls[prevY * depth.cols + prevX];
    if (cx === prevX + 1 && (walls & WALL_E)) return false;
    if (cx === prevX - 1 && (walls & WALL_W)) return false;
    if (cy === prevY + 1 && (walls & WALL_S)) return false;
    if (cy === prevY - 1 && (walls & WALL_N)) return false;
    for (const gate of depth.gates) {
      if (gate.open) continue;
      const crosses =
        (gate.ax === prevX && gate.ay === prevY && gate.bx === cx && gate.by === cy) ||
        (gate.bx === prevX && gate.by === prevY && gate.ax === cx && gate.ay === cy);
      if (crosses) return false;
    }
    prevX = cx;
    prevY = cy;
  }
  return true;
}

function wardenPathTo(warden, tx, ty) {
  const path = findPath(run.depth, Math.floor(warden.x), Math.floor(warden.y), tx, ty, closedGateEdges());
  warden.path = path ? path.slice(1) : [];
}

function updateWardens(dt, now) {
  const p = run.player;
  for (const warden of run.depth.wardens) {
    const dist = Math.hypot(p.x - warden.x, p.y - warden.y);
    const sees = dist < 3.4 && lineOfSight(warden.x, warden.y, p.x, p.y);
    const hears = p.sprinting && dist < 4.3;
    if (sees) warden.alert = Math.min(1.6, warden.alert + dt * (2.1 - dist * 0.32));
    else if (hears) warden.alert = Math.min(1.2, warden.alert + dt * 0.55);
    else warden.alert = Math.max(0, warden.alert - dt * 0.32);
    const hunting = warden.alert >= 1;
    if (hunting && !warden.wasHunting) sound.alert();
    warden.wasHunting = hunting;

    if (hunting && now >= chaseRepathAt) {
      wardenPathTo(warden, Math.floor(p.x), Math.floor(p.y));
      chaseRepathAt = now + 0.45;
    }
    if (!hunting && warden.path.length === 0) {
      const next = warden.target.x === warden.home.x && warden.target.y === warden.home.y ? warden.away : warden.home;
      warden.target = next;
      wardenPathTo(warden, next.x, next.y);
      if (warden.path.length === 0) {
        warden.target = warden.home;
        wardenPathTo(warden, warden.home.x, warden.home.y);
      }
    }
    const speed = warden.speed * (hunting ? 1.62 : 1);
    if (warden.path.length > 0) {
      const node = warden.path[0];
      const tx = node.x + 0.5;
      const ty = node.y + 0.5;
      const dx = tx - warden.x;
      const dy = ty - warden.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.06) warden.path.shift();
      else {
        warden.facing = Math.atan2(dy, dx);
        warden.x += (dx / d) * Math.min(d, speed * dt);
        warden.y += (dy / d) * Math.min(d, speed * dt);
      }
    } else if (hunting && dist > 0.01) {
      warden.facing = Math.atan2(p.y - warden.y, p.x - warden.x);
      warden.x += ((p.x - warden.x) / dist) * Math.min(dist, speed * dt);
      warden.y += ((p.y - warden.y) / dist) * Math.min(dist, speed * dt);
    }

    if (dist < 0.56 && now >= invulnerableUntil && run.screen === "playing") {
      invulnerableUntil = now + 2.2;
      run.oil -= 30;
      run.shake = 1;
      run.caughtFlash = 1;
      sound.caught();
      run.burst(p.x, p.y, 26, "#ff8a5c", 2.4, 0.8, 3.4);
      if (run.oil <= 0) {
        run.oil = 0;
        run.gameOver("a warden snuffed the last of the light");
      } else {
        run.toast("Caught! The warden drags you back — 30 oil lost", "#ff9a7a");
        p.x = run.checkpoint.x + 0.5;
        p.y = run.checkpoint.y + 0.5;
        p.vx = 0;
        p.vy = 0;
        p.cellX = run.checkpoint.x;
        p.cellY = run.checkpoint.y;
        warden.x = warden.home.x + 0.5;
        warden.y = warden.home.y + 0.5;
        warden.path = [];
        warden.alert = 0;
      }
    }
  }
}

function updatePickups(now) {
  const p = run.player;
  const near = (item, r) => Math.hypot(p.x - (item.x + 0.5), p.y - (item.y + 0.5)) < r;
  for (const key of run.depth.keys) {
    if (!key.taken && near(key, 0.58)) {
      key.taken = true;
      run.keysHeld++;
      sound.key();
      run.toast("Brass key taken", "#f2d492");
      run.burst(key.x + 0.5, key.y + 0.5, 18, "#f4c95c", 1.8, 0.7, 3);
    }
  }
  for (const gem of run.depth.gems) {
    if (!gem.taken && near(gem, 0.58)) {
      gem.taken = true;
      run.gemsGot++;
      sound.gem();
      run.toast("Gem from a dead end  +" + run.gemsGot, "#7fe7d2");
      run.burst(gem.x + 0.5, gem.y + 0.5, 20, "#4fe0c4", 1.9, 0.8, 3);
    }
  }
  for (const oil of run.depth.oils) {
    if (!oil.taken && near(oil, 0.58)) {
      oil.taken = true;
      run.oil = Math.min(100, run.oil + 36);
      sound.oil();
      run.toast("Oil flask  +36", "#ffb054");
      run.burst(oil.x + 0.5, oil.y + 0.5, 16, "#ffb054", 1.6, 0.7, 3);
    }
  }
  for (const post of run.depth.posts) {
    if (!post.lit && near(post, 0.85)) {
      post.lit = true;
      run.checkpoint = { x: post.x, y: post.y };
      sound.post();
      run.toast("Lantern post lit — a place to be dragged back to", "#ffd9a0");
      run.burst(post.x + 0.5, post.y + 0.4, 22, "#ffb054", 1.7, 0.9, 3.2);
    }
  }
  for (const gate of run.depth.gates) {
    if (gate.open) continue;
    const mx = (gate.ax + gate.bx) / 2 + 0.5;
    const my = (gate.ay + gate.by) / 2 + 0.5;
    if (Math.hypot(p.x - mx, p.y - my) < 0.92) {
      if (run.keysHeld > 0) {
        gate.open = true;
        run.keysHeld--;
        sound.gate();
        run.toast("The brass gate grinds open", "#f2d492");
        run.burst(mx, my, 24, "#c9d4f2", 2, 0.8, 3);
        run.shake = Math.max(run.shake, 0.35);
      } else if (now - lockedToastAt > 2.4) {
        lockedToastAt = now;
        sound.locked();
        run.toast("Locked. Somewhere behind you, a brass key waits", "#c6cdea");
      }
    }
  }
}

function refreshObjective() {
  const closed = run.depth.gates.some((g) => !g.open);
  if (run.oil < 18) run.objective = "Your lantern is starving — find oil";
  else if (closed && run.keysHeld === 0) run.objective = "Find the brass key";
  else if (closed) run.objective = "Open the brass gate";
  else if (run.seenExit) run.objective = "The gilded door is on your map — go";
  else run.objective = "Reach the gilded door";
}

function update(dt, now) {
  if (input.wasPressed("KeyM")) {
    const muted = sound.toggleMute();
    run.toast(muted ? "Sound off" : "Sound on", "#c6cdea");
  }
  if (run.screen === "title") {
    if (input.wasPressed("Enter", "Space") || input.takeClick()) {
      sound.ui();
      run.screen = "playing";
    }
    return;
  }
  if (run.screen === "tally") {
    if (input.wasPressed("Enter", "Space") || input.takeClick()) {
      sound.ui();
      run.startDepth(run.level + 1);
      run.screen = "playing";
    }
    return;
  }
  if (run.screen === "over") {
    if (input.wasPressed("Enter", "Space") || input.takeClick()) {
      sound.ui();
      const seed = "emberwick-" + Math.floor(Math.random() * 1e9);
      run = new Run(seed);
      run.screen = "playing";
    }
    return;
  }
  if (input.wasPressed("KeyP", "Escape")) run.paused = !run.paused;
  if (run.paused) return;
  if (input.wasPressed("KeyR")) {
    run.startDepth(run.level);
    run.toast("Depth restarted — the map forgets", "#c6cdea");
    return;
  }
  if (input.wasPressed("Space") && run.oil > 4) {
    run.oil -= 4;
    run.compassUntil = now + 2.6;
    sound.compass();
  }
  if (input.wasPressed("KeyC") || input.takeClick()) {
    run.chalk.push({ x: run.player.x, y: run.player.y });
    if (run.chalk.length > 12) run.chalk.shift();
    sound.chalk();
    run.burst(run.player.x, run.player.y + 0.3, 7, "#bcd7ff", 0.8, 0.5, 2.4);
  }

  movePlayer(dt, now);
  run.levelTime += dt;
  run.totalTime += dt;
  run.oil -= oilDrainPerSecond(run.level, run.player.sprinting) * dt;
  if (run.oil <= 0) {
    run.oil = 0;
    sound.caught();
    run.gameOver("the oil ran dry in the dark");
    return;
  }
  run.exploreAround(run.player.x, run.player.y, lightRadius(run.oil));
  updatePickups(now);
  updateWardens(dt, now);
  refreshObjective();

  if (Math.floor(run.player.x) === run.depth.exit.x && Math.floor(run.player.y) === run.depth.exit.y) {
    sound.door();
    run.burst(run.depth.exit.x + 0.5, run.depth.exit.y + 0.5, 46, "#f4c95c", 2.8, 1.2, 3.6);
    run.finishDepth();
  }
}

// A staged moment for screenshots and sharing: walk the true path to a point
// in the depth, with the map, clock and satchel a real run would have earned.
function stageDemo(seed, level, progress) {
  run = new Run(seed);
  run.startDepth(level);
  run.screen = "playing";
  const solution = run.depth.solution;
  const at = Math.max(1, Math.min(solution.length - 2, Math.floor(solution.length * progress)));
  const cell = solution[at];
  for (let i = 0; i <= at; i++) {
    run.exploreAround(solution[i].x + 0.5, solution[i].y + 0.5, 2.85);
    if (i % 8 === 4) {
      const side = solution[i];
      run.exploreAround(side.x + 0.5, side.y + 0.5, 3.7);
    }
  }
  run.player.x = cell.x + 0.5;
  run.player.y = cell.y + 0.5;
  run.player.cellX = cell.x;
  run.player.cellY = cell.y;
  run.player.facing = solution[at + 1].x >= cell.x ? 1 : -1;
  run.player.moving = true;
  run.player.walkPhase = 2.1;
  run.steps = Math.round(at * 1.38);
  run.levelTime = run.depth.par * progress * 1.04;
  run.totalTime = run.levelTime + (level - 1) * 96;
  run.oil = 63;
  run.score = (level - 1) * 1450 + 420;
  run.gemsGot = Math.min(2, run.depth.gems.length);
  for (let i = 0; i < run.gemsGot; i++) run.depth.gems[i].taken = true;
  if (run.depth.posts[0]) {
    run.depth.posts[0].lit = true;
    run.checkpoint = { x: run.depth.posts[0].x, y: run.depth.posts[0].y };
  }
  if (run.depth.keys.length > 0 && progress > 0.62) {
    run.depth.keys[0].taken = true;
    run.keysHeld = 1;
  }
  run.chalk = [
    { x: solution[Math.floor(at * 0.45)].x + 0.5, y: solution[Math.floor(at * 0.45)].y + 0.5 },
    { x: solution[Math.floor(at * 0.8)].x + 0.5, y: solution[Math.floor(at * 0.8)].y + 0.5 },
  ];
  refreshObjective();
  return run;
}

if (params.has("demo")) {
  const [seed, level, progress] = params.get("demo").split(",");
  stageDemo(seed || "emberwick-demo", Number(level || 3), Number(progress || 0.55));
  if (params.has("compass")) run.compassUntil = 1e9;
  const screen = params.get("screen");
  if (screen === "title") run.screen = "title";
  if (screen === "tally") {
    run.gemsGot = Math.min(4, run.depth.gems.length);
    run.finishDepth();
  }
  if (screen === "over") {
    run.score = 2840;
    run.gameOver("a warden snuffed the last of the light");
  }
}

let last = performance.now() / 1000;
function frame() {
  const realNow = performance.now() / 1000;
  const now = still ? 1234.5 : realNow;
  const dt = still ? 0 : Math.min(0.05, realNow - last);
  last = realNow;
  if (!still && dt > 0) {
    update(dt, now);
    run.shake = Math.max(0, run.shake - dt * 2.6);
    run.caughtFlash = Math.max(0, run.caughtFlash - dt * 1.8);
    run.particles = run.particles.filter((p) => now - p.born <= p.life);
    for (const p of run.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += dt * 1.4;
      p.vx *= 0.96;
    }
    run.toasts = run.toasts.filter((t) => now - t.born <= 3.4);
  }
  drawWorld(ctx, run, now, { actors: run.screen !== "title" });
  if (run.screen === "playing") {
    drawMinimap(ctx, run, now);
    drawHud(ctx, run, now);
    if (run.paused) drawPaused(ctx);
  } else if (run.screen === "title") {
    drawTitle(ctx, run, now);
  } else if (run.screen === "tally") {
    drawTally(ctx, run, now);
  } else if (run.screen === "over") {
    drawGameOver(ctx, run, now);
  }
  requestAnimationFrame(frame);
}
frame();
