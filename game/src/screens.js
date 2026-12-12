// Emberwick's screens: the title over a living maze, the depth tally where a
// run is counted, and the dark ending when the lantern starves. All drawn on
// the same canvas as the game, so screenshots show exactly what players see.
import { VIEW_W, VIEW_H, formatTime } from "./state.js";

function dimBackdrop(ctx, alpha) {
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 120, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  grad.addColorStop(0, "rgba(5,7,20," + alpha * 0.55 + ")");
  grad.addColorStop(1, "rgba(3,4,14," + alpha + ")");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function centredPanel(ctx, w, h) {
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "rgba(12,15,36,0.92)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(212,175,105,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.stroke();
  ctx.strokeStyle = "rgba(212,175,105,0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 7, y + 7, w - 14, h - 14, 13);
  ctx.stroke();
  return { x, y, w, h };
}

function lanternMark(ctx, cx, cy, now) {
  const flicker = 0.92 + 0.16 * Math.sin(now * 11) + 0.06 * Math.sin(now * 23);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 74 * flicker);
  glow.addColorStop(0, "rgba(255,240,190,0.95)");
  glow.addColorStop(0.4, "rgba(255,186,92,0.55)");
  glow.addColorStop(1, "rgba(255,140,50,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 74 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2b2118";
  ctx.fillRect(cx - 15, cy - 20, 30, 40);
  ctx.strokeStyle = "#d9a83f";
  ctx.lineWidth = 2.6;
  ctx.strokeRect(cx - 15, cy - 20, 30, 40);
  ctx.beginPath();
  ctx.arc(cx, cy - 27, 10, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = "#ffe9b0";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, 7.5, 12 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTitle(ctx, run, now) {
  dimBackdrop(ctx, 0.72);
  ctx.textAlign = "center";
  lanternMark(ctx, VIEW_W / 2, 150, now);
  ctx.fillStyle = "#f7ead0";
  ctx.font = "700 92px Georgia, serif";
  ctx.shadowColor = "rgba(255,170,70,0.45)";
  ctx.shadowBlur = 34;
  ctx.fillText("EMBERWICK", VIEW_W / 2, 288);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#f2d492";
  ctx.font = "italic 600 27px Georgia, serif";
  ctx.fillText("The Lantern Maze", VIEW_W / 2, 332);
  ctx.fillStyle = "#c6cdea";
  ctx.font = "19px Georgia, serif";
  ctx.fillText("You are the cartographer. Your lantern is the clock, the map fills where its light has been,", VIEW_W / 2, 384);
  ctx.fillText("and every wrong turn is paid for in oil. Find the key, mind the wardens, reach the gilded door.", VIEW_W / 2, 412);

  const rows = [
    ["WASD / arrows", "walk the corridors"],
    ["Shift", "sprint — faster, thirstier, louder"],
    ["Space", "compass pulse toward the door (4 oil)"],
    ["C / click", "chalk a mark on stone and map"],
    ["P · M · R", "pause · mute · restart the depth"],
  ];
  ctx.font = "17px Georgia, serif";
  let y = 462;
  for (const [key, what] of rows) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#f2d492";
    ctx.font = "700 17px Georgia, serif";
    ctx.fillText(key, VIEW_W / 2 - 16, y);
    ctx.textAlign = "left";
    ctx.fillStyle = "#aab4d8";
    ctx.font = "17px Georgia, serif";
    ctx.fillText(what, VIEW_W / 2 + 16, y);
    y += 27;
  }
  ctx.textAlign = "center";
  if (run.best.score > 0) {
    ctx.fillStyle = "#8b93b8";
    ctx.font = "16px Georgia, serif";
    ctx.fillText("best run: " + run.best.score + " points · depth " + run.best.depth, VIEW_W / 2, y + 12);
    y += 34;
  }
  const pulse = 0.72 + 0.28 * Math.sin(now * 3.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#ffe9b0";
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("Press Enter to descend", VIEW_W / 2, y + 38);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

function tallyRow(ctx, panel, y, label, value, accent) {
  ctx.textAlign = "left";
  ctx.fillStyle = "#aab4d8";
  ctx.font = "19px Georgia, serif";
  ctx.fillText(label, panel.x + 52, y);
  ctx.textAlign = "right";
  ctx.fillStyle = accent ? "#f2d492" : "#eef1ff";
  ctx.font = "700 20px Georgia, serif";
  ctx.fillText(value, panel.x + panel.w - 52, y);
}

export function drawTally(ctx, run, now) {
  dimBackdrop(ctx, 0.66);
  const t = run.tally;
  const panel = centredPanel(ctx, 560, 566);
  ctx.textAlign = "center";
  lanternMark(ctx, VIEW_W / 2, panel.y + 58, now);
  ctx.fillStyle = "#f7ead0";
  ctx.font = "700 40px Georgia, serif";
  ctx.fillText("DEPTH " + t.level + " MAPPED", VIEW_W / 2, panel.y + 138);
  ctx.fillStyle = "#f2d492";
  ctx.font = "italic 600 19px Georgia, serif";
  ctx.fillText("the gilded door swings wide", VIEW_W / 2, panel.y + 166);
  let y = panel.y + 212;
  tallyRow(ctx, panel, y, "Time on the clock", formatTime(t.time) + "  (par " + formatTime(t.par) + ")"); y += 34;
  tallyRow(ctx, panel, y, "Steps counted", String(t.steps)); y += 34;
  tallyRow(ctx, panel, y, "Gems from dead ends", t.gems + " / " + t.gemsTotal); y += 34;
  tallyRow(ctx, panel, y, "Map drawn", Math.round(t.explored * 100) + "%"); y += 44;
  ctx.strokeStyle = "rgba(212,175,105,0.4)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(panel.x + 52, y - 22);
  ctx.lineTo(panel.x + panel.w - 52, y - 22);
  ctx.stroke();
  tallyRow(ctx, panel, y, "Depth bonus", "+" + t.depthBonus, true); y += 32;
  tallyRow(ctx, panel, y, "Gem bonus", "+" + t.gemBonus, true); y += 32;
  tallyRow(ctx, panel, y, "Oil unburned", "+" + t.oilBonus, true); y += 32;
  tallyRow(ctx, panel, y, "Under par", "+" + t.timeBonus, true); y += 42;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9b0";
  ctx.font = "700 27px Georgia, serif";
  ctx.fillText("Score " + t.score, VIEW_W / 2, y);
  const pulse = 0.72 + 0.28 * Math.sin(now * 3.4);
  ctx.globalAlpha = pulse;
  ctx.font = "700 21px Georgia, serif";
  ctx.fillText("Press Enter to descend to depth " + (t.level + 1), VIEW_W / 2, panel.y + panel.h - 30);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

export function drawGameOver(ctx, run, now) {
  dimBackdrop(ctx, 0.82);
  const panel = centredPanel(ctx, 560, 430);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e8b4a0";
  ctx.font = "700 44px Georgia, serif";
  ctx.fillText("THE LANTERN DIES", VIEW_W / 2, panel.y + 92);
  ctx.fillStyle = "#c6cdea";
  ctx.font = "italic 600 20px Georgia, serif";
  ctx.fillText(run.overReason || "darkness keeps the rest of the map", VIEW_W / 2, panel.y + 130);
  let y = panel.y + 196;
  tallyRow(ctx, panel, y, "Depth reached", String(run.level)); y += 38;
  tallyRow(ctx, panel, y, "Total time", formatTime(run.totalTime)); y += 38;
  tallyRow(ctx, panel, y, "Total steps", String(run.totalSteps)); y += 38;
  tallyRow(ctx, panel, y, "Gems banked", String(run.gemsBanked)); y += 48;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9b0";
  ctx.font = "700 30px Georgia, serif";
  ctx.fillText("Score " + run.score, VIEW_W / 2, y);
  if (run.best.score > 0) {
    ctx.fillStyle = "#8b93b8";
    ctx.font = "16px Georgia, serif";
    ctx.fillText("best run: " + run.best.score + " points · depth " + run.best.depth, VIEW_W / 2, y + 32);
  }
  const pulse = 0.72 + 0.28 * Math.sin(now * 3.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#ffe9b0";
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText("Press Enter to light a new lantern", VIEW_W / 2, panel.y + panel.h - 32);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

export function drawPaused(ctx) {
  dimBackdrop(ctx, 0.6);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f7ead0";
  ctx.font = "700 46px Georgia, serif";
  ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.fillStyle = "#aab4d8";
  ctx.font = "19px Georgia, serif";
  ctx.fillText("the oil waits with you — press P to walk on", VIEW_W / 2, VIEW_H / 2 + 34);
  ctx.textAlign = "left";
}
