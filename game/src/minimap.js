// The cartographer's map: a parchment panel that fills in only where the
// lantern has been. Unexplored stone stays blank paper — the run's memory,
// drawn at a glance, with the gilded door inked in once it has been seen.
import { WALL_N, WALL_E, WALL_S, WALL_W } from "./maze.js";
import { VIEW_W } from "./state.js";

const PANEL_W = 264;
const PANEL_H = 216;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawMinimap(ctx, run, now) {
  const depth = run.depth;
  const x0 = VIEW_W - PANEL_W - 18;
  const y0 = 16;
  ctx.save();

  // Parchment with a double inked border and a soft drop shadow.
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  const paper = ctx.createLinearGradient(x0, y0, x0 + PANEL_W, y0 + PANEL_H);
  paper.addColorStop(0, "#efdfae");
  paper.addColorStop(0.55, "#e6d29b");
  paper.addColorStop(1, "#d9bf83");
  roundRect(ctx, x0, y0, PANEL_W, PANEL_H, 10);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(90,64,28,0.85)";
  ctx.lineWidth = 2;
  roundRect(ctx, x0 + 3, y0 + 3, PANEL_W - 6, PANEL_H - 6, 8);
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,64,28,0.35)";
  ctx.lineWidth = 1;
  roundRect(ctx, x0 + 7, y0 + 7, PANEL_W - 14, PANEL_H - 14, 6);
  ctx.stroke();

  ctx.fillStyle = "#4a3517";
  ctx.font = "700 13px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("CARTOGRAPHER'S MAP", x0 + 14, y0 + 24);
  ctx.textAlign = "right";
  ctx.font = "700 13px Georgia, serif";
  ctx.fillText(Math.round(run.exploredShare() * 100) + "% drawn", x0 + PANEL_W - 14, y0 + 24);

  // Fit the whole depth into the panel; cells shrink as depths grow.
  const mapX = x0 + 14;
  const mapY = y0 + 34;
  const mapW = PANEL_W - 28;
  const mapH = PANEL_H - 50;
  const cell = Math.min(mapW / depth.cols, mapH / depth.rows);
  const ox = mapX + (mapW - cell * depth.cols) / 2;
  const oy = mapY + (mapH - cell * depth.rows) / 2;

  // Faint survey grid under the blank paper.
  ctx.strokeStyle = "rgba(90,64,28,0.10)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 0; gx <= depth.cols; gx += 2) {
    ctx.moveTo(ox + gx * cell, oy);
    ctx.lineTo(ox + gx * cell, oy + depth.rows * cell);
  }
  for (let gy = 0; gy <= depth.rows; gy += 2) {
    ctx.moveTo(ox, oy + gy * cell);
    ctx.lineTo(ox + depth.cols * cell, oy + gy * cell);
  }
  ctx.stroke();

  // Explored corridors: warm floor, inked walls.
  for (const id of run.explored) {
    const comma = id.indexOf(",");
    const cx = Number(id.slice(0, comma));
    const cy = Number(id.slice(comma + 1));
    ctx.fillStyle = "rgba(255,248,220,0.75)";
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
  }
  ctx.strokeStyle = "#4a3517";
  ctx.lineWidth = Math.max(1.4, cell * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const id of run.explored) {
    const comma = id.indexOf(",");
    const cx = Number(id.slice(0, comma));
    const cy = Number(id.slice(comma + 1));
    const walls = depth.walls[cy * depth.cols + cx];
    const px = ox + cx * cell;
    const py = oy + cy * cell;
    if (walls & WALL_N) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (walls & WALL_S) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (walls & WALL_W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (walls & WALL_E) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  const dot = (cx, cy, r, fill, ring) => {
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (ring) {
      ctx.strokeStyle = ring;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  };

  // Finds the lantern has revealed stay inked: keys, gems, oil, posts.
  for (const key of depth.keys) {
    if (!key.taken && run.explored.has(key.x + "," + key.y)) dot(key.x, key.y, Math.max(2.4, cell * 0.2), "#b8860b", "#6b4e08");
  }
  for (const gem of depth.gems) {
    if (!gem.taken && run.explored.has(gem.x + "," + gem.y)) dot(gem.x, gem.y, Math.max(2, cell * 0.16), "#2e9e8b", "#14524a");
  }
  for (const oil of depth.oils) {
    if (!oil.taken && run.explored.has(oil.x + "," + oil.y)) dot(oil.x, oil.y, Math.max(2, cell * 0.16), "#d97b29", "#7a3f10");
  }
  for (const post of depth.posts) {
    if (post.lit) dot(post.x, post.y, Math.max(2.2, cell * 0.18), "#ffb054", "#8a5510");
  }
  for (const mark of run.chalk) {
    const px = ox + mark.x * cell;
    const py = oy + mark.y * cell;
    ctx.strokeStyle = "rgba(70,90,160,0.9)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px - 3, py - 3); ctx.lineTo(px + 3, py + 3);
    ctx.moveTo(px + 3, py - 3); ctx.lineTo(px - 3, py + 3);
    ctx.stroke();
  }
  for (const warden of depth.wardens) {
    const wx = Math.floor(warden.x);
    const wy = Math.floor(warden.y);
    if (run.explored.has(wx + "," + wy)) dot(wx, wy, Math.max(2.6, cell * 0.22), "#b03a2e", "#5e1a12");
  }

  // The gilded door, once seen — or pinged by a compass pulse.
  const compassLive = now < run.compassUntil;
  if (run.seenExit || compassLive) {
    const ex = ox + (depth.exit.x + 0.5) * cell;
    const ey = oy + (depth.exit.y + 0.5) * cell;
    const pulse = 1 + 0.25 * Math.sin(now * 5);
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(4, cell * 0.34) * pulse, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,196,64,0.35)";
    ctx.fill();
    ctx.fillStyle = "#8a5a08";
    const s = Math.max(3.4, cell * 0.3);
    ctx.fillRect(ex - s / 2, ey - s / 2, s, s);
    ctx.strokeStyle = "#5e3d05";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(ex - s / 2, ey - s / 2, s, s);
    if (compassLive) {
      const ringR = ((now * 46) % 26) + 6;
      ctx.beginPath();
      ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(160,100,10," + Math.max(0, 0.8 - ringR / 34) + ")";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // The cartographer, a breathing ink dot with a facing tick.
  const px = ox + run.player.x * cell;
  const py = oy + run.player.y * cell;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.4, cell * 0.3) * (1 + 0.12 * Math.sin(now * 6)), 0, Math.PI * 2);
  ctx.fillStyle = "#274b8f";
  ctx.fill();
  ctx.strokeStyle = "#f7ead0";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}
