// Rendering Emberwick: stone corridors under lantern light. Walls are raised
// blocks with a lit top face and a shadowed front, the floor remembers every
// cell's own stones, and darkness is a real layer the lantern punches holes
// in — torches, the gilded door and lit posts each keep their own small pool
// of light, so the exit is findable by glow before it is found by map.
import { WALL_N, WALL_E, WALL_S, WALL_W } from "./maze.js";
import { cellHash } from "./rng.js";
import { VIEW_W, VIEW_H, TILE, formatTime, lightRadius } from "./state.js";

const darkness = document.createElement("canvas");
darkness.width = VIEW_W;
darkness.height = VIEW_H;

export function cameraFor(run, now) {
  const viewCols = VIEW_W / TILE;
  const viewRows = VIEW_H / TILE;
  const depth = run.depth;
  let cx = run.player.x - viewCols / 2;
  let cy = run.player.y - viewRows / 2;
  cx = depth.cols <= viewCols ? (depth.cols - viewCols) / 2 : Math.max(-0.7, Math.min(depth.cols - viewCols + 0.7, cx));
  cy = depth.rows <= viewRows ? (depth.rows - viewRows) / 2 : Math.max(-0.7, Math.min(depth.rows - viewRows + 0.7, cy));
  if (run.shake > 0.01) {
    cx += (Math.random() - 0.5) * run.shake * 0.14;
    cy += (Math.random() - 0.5) * run.shake * 0.14;
  }
  return { x: cx, y: cy, now };
}

function sx(cam, wx) { return (wx - cam.x) * TILE; }
function sy(cam, wy) { return (wy - cam.y) * TILE; }

function visibleRange(cam, depth) {
  return {
    x0: Math.max(0, Math.floor(cam.x) - 1),
    y0: Math.max(0, Math.floor(cam.y) - 1),
    x1: Math.min(depth.cols - 1, Math.ceil(cam.x + VIEW_W / TILE) + 1),
    y1: Math.min(depth.rows - 1, Math.ceil(cam.y + VIEW_H / TILE) + 1),
  };
}

function drawFloor(ctx, run, cam) {
  const depth = run.depth;
  const range = visibleRange(cam, depth);
  ctx.fillStyle = "#070a18";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const px = sx(cam, x);
      const py = sy(cam, y);
      const h = cellHash(x, y, depth.level);
      const light = 15 + h * 7;
      ctx.fillStyle = "hsl(" + (228 + h * 14) + " 34% " + light + "%)";
      ctx.fillRect(px, py, TILE + 1, TILE + 1);
      // Flagstone seams and the odd crack, fixed per cell.
      ctx.strokeStyle = "rgba(6,8,20,0.5)";
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = "rgba(190,205,255,0.06)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 4, py + TILE * (0.3 + h * 0.4));
      ctx.lineTo(px + TILE - 4, py + TILE * (0.3 + h * 0.4));
      ctx.stroke();
      if (h > 0.86) {
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.moveTo(px + TILE * 0.2, py + TILE * 0.75);
        ctx.lineTo(px + TILE * 0.45, py + TILE * 0.55);
        ctx.lineTo(px + TILE * 0.7, py + TILE * 0.68);
        ctx.stroke();
      }
      if (h < 0.07) {
        ctx.fillStyle = "rgba(64,120,86,0.20)";
        ctx.beginPath();
        ctx.ellipse(px + TILE * (0.25 + h * 4), py + TILE * 0.72, TILE * 0.16, TILE * 0.09, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // A worn runner rug points the last steps to the gilded door.
  const ex = sx(cam, depth.exit.x);
  const ey = sy(cam, depth.exit.y);
  ctx.fillStyle = "rgba(122,42,52,0.55)";
  ctx.fillRect(ex + TILE * 0.18, ey + TILE * 0.1, TILE * 0.64, TILE * 0.9);
  ctx.strokeStyle = "rgba(232,190,106,0.65)";
  ctx.lineWidth = 2;
  ctx.strokeRect(ex + TILE * 0.24, ey + TILE * 0.16, TILE * 0.52, TILE * 0.78);
}

function wallBlock(ctx, x, y, w, h, horizontal) {
  // Shadow the block casts south, then front face, then lit top face.
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.fillRect(x, y + h - 2, w, 12);
  const front = ctx.createLinearGradient(0, y, 0, y + h);
  front.addColorStop(0, "#3d4a7d");
  front.addColorStop(1, "#232c52");
  ctx.fillStyle = front;
  ctx.fillRect(x, y, w, h);
  const topH = horizontal ? Math.min(11, h * 0.62) : h;
  const top = ctx.createLinearGradient(0, y - 6, 0, y + topH);
  top.addColorStop(0, "#7183bd");
  top.addColorStop(1, "#4c5d99");
  ctx.fillStyle = top;
  if (horizontal) ctx.fillRect(x, y - 6, w, topH + 6);
  else ctx.fillRect(x - 4, y, Math.min(11, w * 0.62) + 4, h);
  // Mortar joints.
  ctx.strokeStyle = "rgba(10,13,32,0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (horizontal) {
    for (let jx = x + TILE / 2; jx < x + w - 4; jx += TILE / 2) {
      ctx.moveTo(jx, y + 2);
      ctx.lineTo(jx, y + h - 2);
    }
    ctx.moveTo(x, y + h / 2 + 3);
    ctx.lineTo(x + w, y + h / 2 + 3);
  } else {
    for (let jy = y + TILE / 2; jy < y + h - 4; jy += TILE / 2) {
      ctx.moveTo(x + 2, jy);
      ctx.lineTo(x + w - 2, jy);
    }
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(220,232,255,0.20)";
  if (horizontal) ctx.fillRect(x, y - 6, w, 2.4);
  else ctx.fillRect(x - 4, y, 2.4, h);
}

function drawWalls(ctx, run, cam) {
  const depth = run.depth;
  const range = visibleRange(cam, depth);
  const thick = 17;
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const walls = depth.walls[y * depth.cols + x];
      const px = sx(cam, x);
      const py = sy(cam, y);
      if (walls & WALL_N) wallBlock(ctx, px - thick / 2, py - thick / 2, TILE + thick, thick, true);
      if (walls & WALL_W) wallBlock(ctx, px - thick / 2, py - thick / 2, thick, TILE + thick, false);
      if (y === depth.rows - 1 && (walls & WALL_S)) wallBlock(ctx, px - thick / 2, py + TILE - thick / 2, TILE + thick, thick, true);
      if (x === depth.cols - 1 && (walls & WALL_E)) wallBlock(ctx, px + TILE - thick / 2, py - thick / 2, thick, TILE + thick, false);
    }
  }
}

function drawTorches(ctx, run, cam, now) {
  for (const torch of run.depth.torches) {
    const px = sx(cam, torch.x + 0.5);
    const py = sy(cam, torch.y) + 14;
    if (px < -60 || py < -60 || px > VIEW_W + 60 || py > VIEW_H + 60) continue;
    const flicker = 0.85 + 0.3 * Math.sin(now * 11 + torch.x * 3.1 + torch.y * 1.7);
    ctx.strokeStyle = "#5a3d1e";
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(px, py + 18);
    ctx.lineTo(px, py + 4);
    ctx.stroke();
    ctx.fillStyle = "#2b2118";
    ctx.beginPath();
    ctx.moveTo(px - 7, py + 6);
    ctx.lineTo(px + 7, py + 6);
    ctx.lineTo(px + 4, py - 2);
    ctx.lineTo(px - 4, py - 2);
    ctx.closePath();
    ctx.fill();
    const flame = ctx.createRadialGradient(px, py - 8, 1, px, py - 8, 24 * flicker);
    flame.addColorStop(0, "rgba(255,240,190,0.98)");
    flame.addColorStop(0.45, "rgba(255,166,70,0.8)");
    flame.addColorStop(1, "rgba(255,110,40,0)");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(px, py - 9, 11 * flicker, 19 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,246,210,0.95)";
    ctx.beginPath();
    ctx.ellipse(px, py - 6, 4.4 * flicker, 8.5 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawKey(ctx, px, py, now) {
  const bob = Math.sin(now * 3.2 + px * 0.05) * 3;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = "#e8be6a";
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.arc(-9, 0, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(17, 0);
  ctx.moveTo(11, 0);
  ctx.lineTo(11, 7);
  ctx.moveTo(17, 0);
  ctx.lineTo(17, 9);
  ctx.stroke();
  ctx.restore();
}

function drawGem(ctx, px, py, now) {
  const bob = Math.sin(now * 2.6 + px * 0.07) * 3;
  const sparkle = 0.6 + 0.4 * Math.sin(now * 5 + py * 0.1);
  ctx.save();
  ctx.translate(px, py + bob);
  const body = ctx.createLinearGradient(0, -15, 0, 15);
  body.addColorStop(0, "#7fe7d2");
  body.addColorStop(0.55, "#25a98f");
  body.addColorStop(1, "#116b5c");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, -4);
  ctx.lineTo(0, 16);
  ctx.lineTo(-11, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(220,255,246,0.8)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-11, -4);
  ctx.lineTo(11, -4);
  ctx.moveTo(0, -16);
  ctx.lineTo(0, 16);
  ctx.strokeStyle = "rgba(10,60,50,0.45)";
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255," + sparkle + ")";
  ctx.beginPath();
  ctx.arc(-4, -8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOil(ctx, px, py, now) {
  const bob = Math.sin(now * 2.9 + py * 0.06) * 2.4;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.fillStyle = "rgba(217,123,41,0.92)";
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(4, -14);
  ctx.lineTo(6, -6);
  ctx.quadraticCurveTo(12, 0, 11, 9);
  ctx.quadraticCurveTo(10, 16, 0, 16);
  ctx.quadraticCurveTo(-10, 16, -11, 9);
  ctx.quadraticCurveTo(-12, 0, -6, -6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(90,45,8,0.8)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#7a4a16";
  ctx.fillRect(-4.5, -19, 9, 6);
  ctx.fillStyle = "rgba(255,226,160,0.9)";
  ctx.beginPath();
  ctx.ellipse(-3.5, 2, 2.6, 6, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPost(ctx, px, py, lit, now) {
  ctx.strokeStyle = "#4c3520";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(px, py + 22);
  ctx.lineTo(px, py - 18);
  ctx.stroke();
  ctx.fillStyle = "#2b2118";
  ctx.fillRect(px - 9, py - 32, 18, 20);
  ctx.strokeStyle = "#c9a45c";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(px - 9, py - 32, 18, 20);
  if (lit) {
    const flicker = 0.9 + 0.2 * Math.sin(now * 9 + px * 0.04);
    const glow = ctx.createRadialGradient(px, py - 22, 1, px, py - 22, 20 * flicker);
    glow.addColorStop(0, "rgba(255,240,190,0.98)");
    glow.addColorStop(0.5, "rgba(255,176,84,0.8)");
    glow.addColorStop(1, "rgba(255,140,50,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py - 22, 20 * flicker, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(120,130,170,0.5)";
    ctx.fillRect(px - 5, py - 28, 10, 12);
  }
}

function drawDoor(ctx, run, cam, now) {
  const depth = run.depth;
  const px = sx(cam, depth.exit.x + 0.5);
  const py = sy(cam, depth.exit.y + 0.5);
  const pulse = 0.75 + 0.25 * Math.sin(now * 2.4);
  // Light spilling from under and around the door.
  const spill = ctx.createRadialGradient(px, py, 6, px, py, TILE * 1.5);
  spill.addColorStop(0, "rgba(255,214,110," + 0.5 * pulse + ")");
  spill.addColorStop(1, "rgba(255,180,70,0)");
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.arc(px, py, TILE * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Arched gilded door.
  const w = 54;
  const h = 76;
  const top = py - h / 2 - 8;
  const gold = ctx.createLinearGradient(px - w / 2, top, px + w / 2, top + h);
  gold.addColorStop(0, "#f4d488");
  gold.addColorStop(0.5, "#d9a83f");
  gold.addColorStop(1, "#9a6d1c");
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(px - w / 2, top + h);
  ctx.lineTo(px - w / 2, top + w / 2);
  ctx.arc(px, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(px + w / 2, top + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#6e4c0e";
  ctx.lineWidth = 3;
  ctx.stroke();
  // Inner leaf, dark with a bright seam.
  ctx.fillStyle = "#3a2a10";
  ctx.beginPath();
  ctx.moveTo(px - w / 2 + 9, top + h);
  ctx.lineTo(px - w / 2 + 9, top + w / 2);
  ctx.arc(px, top + w / 2, w / 2 - 9, Math.PI, 0);
  ctx.lineTo(px + w / 2 - 9, top + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,226,150," + pulse + ")";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(px, top + 12);
  ctx.lineTo(px, top + h);
  ctx.stroke();
  // Ring handles and rune studs.
  ctx.strokeStyle = "#f4d488";
  ctx.lineWidth = 2.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + side * 10, py + 6, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff3cf";
  for (let i = 0; i < 5; i++) {
    const angle = Math.PI + (i / 4) * Math.PI;
    ctx.beginPath();
    ctx.arc(px + Math.cos(angle) * (w / 2 - 4), top + w / 2 + Math.sin(angle) * (w / 2 - 4), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = "700 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,232,170,0.95)";
  ctx.fillText("THE GILDED DOOR", px, top + h + 22);
}

function drawGates(ctx, run, cam) {
  for (const gate of run.depth.gates) {
    const ax = sx(cam, gate.ax + 0.5);
    const ay = sy(cam, gate.ay + 0.5);
    const bx = sx(cam, gate.bx + 0.5);
    const by = sy(cam, gate.by + 0.5);
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const horizontal = gate.ay === gate.by; // gate bars run across a vertical edge
    ctx.save();
    ctx.translate(mx, my);
    if (!horizontal) ctx.rotate(Math.PI / 2);
    // Stone posts either side of the opening.
    ctx.fillStyle = "#4c5d99";
    ctx.fillRect(-10, -TILE / 2 - 6, 20, 13);
    ctx.fillRect(-10, TILE / 2 - 7, 20, 13);
    ctx.fillStyle = "#7183bd";
    ctx.fillRect(-10, -TILE / 2 - 6, 20, 4);
    ctx.fillRect(-10, TILE / 2 - 7, 20, 4);
    if (!gate.open) {
      // Portcullis bars across the opening, two cross rails, brass lock.
      ctx.strokeStyle = "#8fa0c9";
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * (TILE / 7.6));
        ctx.lineTo(0, i * (TILE / 7.6));
        ctx.stroke();
      }
      ctx.strokeStyle = "#aebadd";
      ctx.lineWidth = 3.2;
      for (const railY of [-TILE / 4, TILE / 4]) {
        ctx.beginPath();
        ctx.moveTo(-8, railY);
        ctx.lineTo(8, railY);
        ctx.stroke();
      }
      ctx.strokeStyle = "#5d6d9e";
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(0, -TILE / 2 + 4);
      ctx.lineTo(0, TILE / 2 - 4);
      ctx.stroke();
      ctx.strokeStyle = "#c3cfee";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-1.8, -TILE / 2 + 4);
      ctx.lineTo(-1.8, TILE / 2 - 4);
      ctx.stroke();
      // Brass lock.
      ctx.fillStyle = "#d9a83f";
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6e4c0e";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#3a2a10";
      ctx.beginPath();
      ctx.arc(0, -2, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-1.8, -2, 3.6, 7);
    } else {
      ctx.strokeStyle = "rgba(154,167,201,0.55)";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(0, -TILE / 2);
      ctx.lineTo(0, -TILE / 2 + 13);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPlayer(ctx, run, cam, now) {
  const p = run.player;
  const px = sx(cam, p.x);
  const py = sy(cam, p.y);
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.4 : Math.sin(now * 2.2) * 1.1;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(px, py + 24, 21, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.scale(p.facing, 1);
  // Amber scarf trailing behind.
  const flutter = Math.sin(now * 7 + p.walkPhase * 0.7) * 3;
  ctx.fillStyle = "#d97b29";
  ctx.beginPath();
  ctx.moveTo(-8, -16);
  ctx.quadraticCurveTo(-30, -12 + flutter, -38, -2 + flutter * 1.6);
  ctx.quadraticCurveTo(-26, 2, -10, -4);
  ctx.closePath();
  ctx.fill();
  // Cloak: a tall travelling shape, narrow at the shoulders, hemmed wide.
  const cloak = ctx.createLinearGradient(0, -30, 0, 27);
  cloak.addColorStop(0, "#2f948a");
  cloak.addColorStop(1, "#145650");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(14, -26, 15, -4);
  ctx.quadraticCurveTo(16, 14, 13, 26);
  ctx.quadraticCurveTo(6, 29, 0, 27);
  ctx.quadraticCurveTo(-6, 29, -13, 26);
  ctx.quadraticCurveTo(-16, 14, -15, -4);
  ctx.quadraticCurveTo(-14, -26, 0, -30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(6,40,38,0.75)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cloak fold lines.
  ctx.strokeStyle = "rgba(8,52,50,0.5)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.quadraticCurveTo(-7, 8, -8, 24);
  ctx.moveTo(7, -8);
  ctx.quadraticCurveTo(8, 8, 9, 24);
  ctx.stroke();
  // Belt and satchel.
  ctx.fillStyle = "#6b4a26";
  ctx.fillRect(-13, 5, 26, 5);
  ctx.fillStyle = "#d9a83f";
  ctx.fillRect(-3, 5.6, 6, 3.8);
  ctx.fillStyle = "#8a6134";
  ctx.fillRect(-16, 10, 11, 10);
  ctx.strokeStyle = "rgba(60,38,14,0.8)";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-16, 10, 11, 10);
  // Hood and shadowed face.
  ctx.fillStyle = "#1d6f6a";
  ctx.beginPath();
  ctx.arc(0, -22, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(6,40,38,0.75)";
  ctx.stroke();
  ctx.fillStyle = "#eec39c";
  ctx.beginPath();
  ctx.arc(3.6, -20.5, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#22304a";
  ctx.beginPath();
  ctx.arc(6.4, -21.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(217,123,41,0.95)";
  ctx.beginPath();
  ctx.ellipse(0, -12.5, 8.6, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lantern arm, swinging with the stride.
  const swing = p.moving ? Math.sin(p.walkPhase) * 5 : Math.sin(now * 2.2) * 1.6;
  const lx = 20 + swing * 0.4;
  const ly = 2 + Math.abs(swing) * 0.5;
  ctx.strokeStyle = "#155e5a";
  ctx.lineWidth = 6.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(11, -4);
  ctx.quadraticCurveTo(19, 0, lx, ly - 8);
  ctx.stroke();
  const flicker = 0.9 + 0.18 * Math.sin(now * 12.7) + 0.08 * Math.sin(now * 29);
  const glow = ctx.createRadialGradient(lx, ly + 2, 1, lx, ly + 2, 30 * flicker);
  glow.addColorStop(0, "rgba(255,242,196,0.98)");
  glow.addColorStop(0.42, "rgba(255,186,92,0.85)");
  glow.addColorStop(1, "rgba(255,140,50,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly + 2, 30 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe9b0";
  ctx.fillRect(lx - 5, ly - 6.5, 10, 14);
  ctx.fillStyle = "#2b2118";
  ctx.fillRect(lx - 7, ly - 10, 14, 3.6);
  ctx.fillRect(lx - 7, ly + 7.6, 14, 3.6);
  ctx.strokeStyle = "#c9a45c";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(lx - 6.5, ly - 8, 13, 17);
  ctx.beginPath();
  ctx.moveTo(lx, ly - 8);
  ctx.lineTo(lx, ly + 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(lx, ly - 12, 4.6, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawWarden(ctx, warden, cam, now) {
  const px = sx(cam, warden.x);
  const py = sy(cam, warden.y);
  if (px < -90 || py < -90 || px > VIEW_W + 90 || py > VIEW_H + 90) return;
  // Vision cone while hunting.
  if (warden.alert > 0.15) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(warden.facing);
    const cone = ctx.createRadialGradient(0, 0, 8, 0, 0, TILE * 3.1);
    cone.addColorStop(0, "rgba(255,84,60," + 0.3 * warden.alert + ")");
    cone.addColorStop(1, "rgba(255,84,60,0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, TILE * 3.1, -0.62, 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const bob = Math.abs(Math.sin(now * 5.4 + warden.home.x)) * 2.6;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(px, py + 27, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.scale(Math.cos(warden.facing) >= 0 ? 1 : -1, 1);
  const cloak = ctx.createLinearGradient(0, -34, 0, 28);
  cloak.addColorStop(0, "#a34a38");
  cloak.addColorStop(1, "#5e241b");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.quadraticCurveTo(16, -30, 16, 0);
  ctx.quadraticCurveTo(16, 22, 10, 28);
  ctx.lineTo(-10, 28);
  ctx.quadraticCurveTo(-16, 22, -16, 0);
  ctx.quadraticCurveTo(-16, -30, 0, -36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(40,10,6,0.8)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Horned hood.
  ctx.fillStyle = "#7c3527";
  ctx.beginPath();
  ctx.arc(0, -27, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e8dcc0";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 9, -36);
    ctx.quadraticCurveTo(side * 19, -42, side * 21, -31);
    ctx.stroke();
  }
  // Face in shadow, ember eyes.
  ctx.fillStyle = "#1c0f0c";
  ctx.beginPath();
  ctx.arc(2, -25, 8.6, 0, Math.PI * 2);
  ctx.fill();
  const eyeGlow = 0.75 + 0.45 * warden.alert;
  ctx.fillStyle = "rgba(255,120,60," + Math.min(1, eyeGlow) + ")";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(2 + side * 3.6, -26, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Staff with a caged ember.
  ctx.strokeStyle = "#3c2a18";
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(17, 26);
  ctx.lineTo(20, -30);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,110,50,0.9)";
  ctx.beginPath();
  ctx.arc(20, -34, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (warden.alert > 0.85) {
    ctx.font = "700 26px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff6a4d";
    ctx.fillText("!", px, py - 52 - bob);
  }
}

function drawItems(ctx, run, cam, now) {
  const depth = run.depth;
  for (const mark of run.chalk) {
    const px = sx(cam, mark.x);
    const py = sy(cam, mark.y);
    ctx.strokeStyle = "rgba(190,215,255,0.85)";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px - 9, py - 9); ctx.lineTo(px + 9, py + 9);
    ctx.moveTo(px + 9, py - 9); ctx.lineTo(px - 9, py + 9);
    ctx.stroke();
  }
  for (const post of depth.posts) drawPost(ctx, sx(cam, post.x + 0.5), sy(cam, post.y + 0.62), post.lit, now);
  for (const oil of depth.oils) if (!oil.taken) drawOil(ctx, sx(cam, oil.x + 0.5), sy(cam, oil.y + 0.5), now);
  for (const gem of depth.gems) if (!gem.taken) drawGem(ctx, sx(cam, gem.x + 0.5), sy(cam, gem.y + 0.5), now);
  for (const key of depth.keys) if (!key.taken) drawKey(ctx, sx(cam, key.x + 0.5), sy(cam, key.y + 0.5), now);
}

function punchLight(dctx, px, py, radius, strength) {
  const grad = dctx.createRadialGradient(px, py, radius * 0.12, px, py, radius);
  grad.addColorStop(0, "rgba(0,0,0," + strength + ")");
  grad.addColorStop(0.55, "rgba(0,0,0," + strength * 0.72 + ")");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  dctx.fillStyle = grad;
  dctx.beginPath();
  dctx.arc(px, py, radius, 0, Math.PI * 2);
  dctx.fill();
}

function drawLighting(ctx, run, cam, now) {
  const dctx = darkness.getContext("2d");
  dctx.globalCompositeOperation = "source-over";
  dctx.clearRect(0, 0, VIEW_W, VIEW_H);
  dctx.fillStyle = "rgba(4,6,18,0.83)";
  dctx.fillRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = "destination-out";
  const flicker = 1 + 0.045 * Math.sin(now * 12.7) + 0.03 * Math.sin(now * 27.3);
  const px = sx(cam, run.player.x);
  const py = sy(cam, run.player.y);
  punchLight(dctx, px, py, lightRadius(run.oil) * TILE * flicker, 0.98);
  for (const torch of run.depth.torches) {
    punchLight(dctx, sx(cam, torch.x + 0.5), sy(cam, torch.y) + 8, TILE * 1.35, 0.8);
  }
  for (const post of run.depth.posts) {
    if (post.lit) punchLight(dctx, sx(cam, post.x + 0.5), sy(cam, post.y + 0.4), TILE * 1.7, 0.9);
  }
  punchLight(dctx, sx(cam, run.depth.exit.x + 0.5), sy(cam, run.depth.exit.y + 0.5), TILE * 1.9, 0.92);
  for (const gem of run.depth.gems) {
    if (!gem.taken) punchLight(dctx, sx(cam, gem.x + 0.5), sy(cam, gem.y + 0.5), TILE * 0.55, 0.5);
  }
  for (const warden of run.depth.wardens) {
    punchLight(dctx, sx(cam, warden.x), sy(cam, warden.y - 0.3), TILE * 0.8, 0.55);
  }
  ctx.drawImage(darkness, 0, 0);
  // Warm tint inside the lantern's reach.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const warm = ctx.createRadialGradient(px, py, 10, px, py, lightRadius(run.oil) * TILE);
  warm.addColorStop(0, "rgba(255,176,84,0.20)");
  warm.addColorStop(0.6, "rgba(255,150,60,0.07)");
  warm.addColorStop(1, "rgba(255,140,50,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
  // Vignette.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawCompass(ctx, run, cam, now) {
  if (now >= run.compassUntil) return;
  const px = sx(cam, run.player.x);
  const py = sy(cam, run.player.y);
  const dx = run.depth.exit.x + 0.5 - run.player.x;
  const dy = run.depth.exit.y + 0.5 - run.player.y;
  const angle = Math.atan2(dy, dx);
  const fade = Math.min(1, (run.compassUntil - now) / 0.6);
  ctx.save();
  ctx.translate(px + Math.cos(angle) * 64, py + Math.sin(angle) * 64);
  ctx.rotate(angle);
  ctx.globalAlpha = fade;
  ctx.fillStyle = "#f4c95c";
  ctx.strokeStyle = "#7a5410";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, run, cam, now) {
  for (const p of run.particles) {
    const age = now - p.born;
    if (age > p.life) continue;
    const fade = 1 - age / p.life;
    ctx.globalAlpha = fade;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx(cam, p.x), sy(cam, p.y), p.size * fade + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Dust motes drifting in the lantern light, purely from the clock.
  const px = sx(cam, run.player.x);
  const py = sy(cam, run.player.y);
  ctx.fillStyle = "rgba(255,226,170,0.5)";
  for (let i = 0; i < 26; i++) {
    const seed = i * 137.5;
    const mx = px + Math.sin(seed + now * 0.24) * 210 * Math.sin(seed * 0.7);
    const my = py + Math.cos(seed * 1.3 + now * 0.19) * 150;
    ctx.globalAlpha = 0.12 + 0.2 * Math.abs(Math.sin(now * 0.8 + seed));
    ctx.beginPath();
    ctx.arc(mx, my, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, run, now, opts) {
  const cam = cameraFor(run, now);
  drawFloor(ctx, run, cam);
  drawTorches(ctx, run, cam, now);
  drawItems(ctx, run, cam, now);
  drawWalls(ctx, run, cam);
  drawDoor(ctx, run, cam, now);
  drawGates(ctx, run, cam);
  if (!opts || opts.actors !== false) {
    const actors = run.depth.wardens.map((w) => ({ y: w.y, draw: () => drawWarden(ctx, w, cam, now) }));
    actors.push({ y: run.player.y + 0.01, draw: () => drawPlayer(ctx, run, cam, now) });
    actors.sort((a, b) => a.y - b.y);
    for (const actor of actors) actor.draw();
  }
  drawParticles(ctx, run, cam, now);
  drawLighting(ctx, run, cam, now);
  drawCompass(ctx, run, cam, now);
  if (run.caughtFlash > 0.02) {
    ctx.fillStyle = "rgba(190,40,30," + run.caughtFlash * 0.34 + ")";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  return cam;
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "rgba(10,13,32,0.78)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(212,175,105,0.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.stroke();
}

export function drawHud(ctx, run, now) {
  // Run ledger, top left: depth, the clock, the count of steps, the score.
  panel(ctx, 18, 16, 252, 128);
  ctx.textAlign = "left";
  ctx.fillStyle = "#f2d492";
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("DEPTH " + run.level, 36, 50);
  ctx.font = "700 21px Georgia, serif";
  ctx.fillStyle = "#eef1ff";
  ctx.fillText(formatTime(run.levelTime), 36, 82);
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = "#aab4d8";
  ctx.fillText("par " + formatTime(run.depth.par), 128, 82);
  ctx.fillText(run.steps + " steps", 36, 108);
  ctx.fillText("score " + run.score, 128, 108);
  // Gems and keys as drawn icons with counts.
  drawGem(ctx, 48, 128, now);
  ctx.font = "700 16px Georgia, serif";
  ctx.fillStyle = "#bff0e2";
  ctx.fillText(run.gemsGot + " / " + run.depth.gems.length, 66, 134);
  if (run.depth.gates.length > 0) {
    drawKey(ctx, 140, 128, now);
    ctx.fillStyle = "#f2d492";
    ctx.fillText("× " + run.keysHeld, 164, 134);
  }

  // Lantern oil, bottom left: the run's health and light in one bar.
  panel(ctx, 18, VIEW_H - 78, 300, 60);
  ctx.fillStyle = "#f2d492";
  ctx.font = "700 14px Georgia, serif";
  ctx.fillText("LANTERN OIL", 36, VIEW_H - 52);
  const barX = 36;
  const barY = VIEW_H - 44;
  const barW = 264;
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 14, 7);
  ctx.fill();
  const oilFrac = Math.max(0, Math.min(1, run.oil / 100));
  const lowPulse = run.oil < 22 ? 0.65 + 0.35 * Math.sin(now * 8) : 1;
  const oilGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  oilGrad.addColorStop(0, run.oil < 22 ? "#e04a38" : "#d97b29");
  oilGrad.addColorStop(1, "#ffb054");
  ctx.globalAlpha = lowPulse;
  ctx.fillStyle = oilGrad;
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(10, barW * oilFrac), 14, 7);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#eef1ff";
  ctx.font = "700 14px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(Math.ceil(run.oil) + "", barX + barW, VIEW_H - 52);
  ctx.textAlign = "left";

  // Objective pill, bottom centre.
  ctx.font = "italic 600 19px Georgia, serif";
  const objective = run.objective;
  const tw = ctx.measureText(objective).width;
  panel(ctx, VIEW_W / 2 - tw / 2 - 24, VIEW_H - 66, tw + 48, 42);
  ctx.fillStyle = "#f7ead0";
  ctx.textAlign = "center";
  ctx.fillText(objective, VIEW_W / 2, VIEW_H - 38);
  ctx.textAlign = "left";

  // Toasts rise above the objective and fade.
  let toastY = VIEW_H - 96;
  for (let i = run.toasts.length - 1; i >= 0; i--) {
    const toast = run.toasts[i];
    const age = now - toast.born;
    if (age > 3.2) continue;
    ctx.globalAlpha = Math.min(1, (3.2 - age) / 0.7);
    ctx.font = "700 19px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillText(toast.text, VIEW_W / 2 + 2, toastY + 2);
    ctx.fillStyle = toast.color;
    ctx.fillText(toast.text, VIEW_W / 2, toastY);
    toastY -= 28;
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}
