// TumbleWorks render — draws the world on a 2D canvas: sky, ground with
// its pit, the bullseye ring, beams, boxes, balls, springs, ropes, anchors,
// the grab line and the build preview. Colours are flat and bold so the
// scene stays readable when a screenshot is shrunk to a contact sheet.

import { GAP, TARGET } from './world.js';

const SKY_TOP = '#1d2733';
const SKY_BOTTOM = '#2c3a4a';
const GROUND = '#4d7a45';
const GROUND_EDGE = '#6aa563';
const PIT_DARK = '#10151c';

export function drawWorld(ctx, world, view) {
  const { width, height } = world;
  drawSky(ctx, width, height);
  drawGround(ctx, world);
  drawTarget(ctx);
  drawRopes(ctx, world);
  drawSprings(ctx, world);
  drawBeams(ctx, world);
  drawBoxes(ctx, world);
  drawBalls(ctx, world);
  drawAnchors(ctx, world);
  if (view.preview) drawPreview(ctx, view.preview);
  if (view.grabLine) drawGrabLine(ctx, view.grabLine);
  if (view.explosions) drawExplosions(ctx, view.explosions);
  drawWind(ctx, world);
}

function drawSky(ctx, width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, SKY_TOP);
  grad.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Faint build grid, 40 px.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 0; y <= height; y += 40) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  // Soft clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  cloud(ctx, 180, 90, 90); cloud(ctx, 620, 60, 120); cloud(ctx, 1040, 110, 100);
}

function cloud(ctx, x, y, w) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, 22, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.5, y + 8, w * 0.6, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, world) {
  const gy = world.groundY;
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, gy, GAP.x0, world.height - gy);
  ctx.fillRect(GAP.x1, gy, world.width - GAP.x1, world.height - gy);
  ctx.fillStyle = GROUND_EDGE;
  ctx.fillRect(0, gy, GAP.x0, 8);
  ctx.fillRect(GAP.x1, gy, world.width - GAP.x1, 8);
  // The pit: dark walls and a warning stripe.
  ctx.fillStyle = PIT_DARK;
  ctx.fillRect(GAP.x0, gy, GAP.x1 - GAP.x0, world.height - gy);
  ctx.fillStyle = '#f2c94c';
  for (let x = GAP.x0 - 14; x < GAP.x1 + 14; x += 28) {
    ctx.fillRect(x, gy - 4, 14, 4);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE PIT — bridge it!', (GAP.x0 + GAP.x1) / 2, gy + 34);
}

function drawTarget(ctx) {
  ctx.strokeStyle = '#f2c94c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(TARGET.x, TARGET.y, TARGET.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(242,201,76,0.18)';
  ctx.beginPath();
  ctx.arc(TARGET.x, TARGET.y, TARGET.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c94c';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BULLSEYE', TARGET.x, TARGET.y - TARGET.r - 10);
}

function drawRopes(ctx, world) {
  ctx.strokeStyle = '#d8cfc0';
  ctx.lineWidth = 2;
  for (const c of world.constraints) {
    if (c.type !== 'rope' || c.broken) continue;
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
  }
}

function drawSprings(ctx, world) {
  ctx.strokeStyle = '#f2c94c';
  ctx.lineWidth = 3;
  for (const c of world.constraints) {
    if (c.type !== 'spring' || c.broken) continue;
    const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const coils = 6;
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const off = (i % 2 === 0 ? -1 : 1) * 7;
      ctx.lineTo(c.a.x + dx * t + nx * off, c.a.y + dy * t + ny * off);
    }
    ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
  }
}

function drawBeams(ctx, world) {
  for (const c of world.constraints) {
    if (c.type !== 'rod' || c.broken) continue;
    ctx.strokeStyle = c.color;
    ctx.lineWidth = c.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
    // Joint dots at both ends.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(c.a.x, c.a.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(c.b.x, c.b.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoxes(ctx, world) {
  for (const box of world.boxes) {
    const [a, b, c, d] = box.pts;
    ctx.fillStyle = box.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Wood-grain cross.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y);
    ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y);
    ctx.stroke();
  }
}

function drawBalls(ctx, world) {
  for (const p of world.circles) {
    const grad = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.15, p.x, p.y, p.r);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.35, p.color);
    grad.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawAnchors(ctx, world) {
  for (const p of world.anchors) {
    ctx.fillStyle = '#e4572e';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPreview(ctx, preview) {
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.setLineDash([8, 6]);
  if (preview.kind === 'beam') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(preview.x0, preview.y0);
    ctx.lineTo(preview.x1, preview.y1);
    ctx.stroke();
  } else if (preview.kind === 'ball' || preview.kind === 'wheel') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(preview.x, preview.y, preview.r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (preview.kind === 'box') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.strokeRect(preview.x - preview.w / 2, preview.y - preview.h / 2, preview.w, preview.h);
  } else if (preview.kind === 'bomb') {
    ctx.strokeStyle = '#ff6b5e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(preview.x, preview.y, preview.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrabLine(ctx, line) {
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(line.x0, line.y0);
  ctx.lineTo(line.x1, line.y1);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawExplosions(ctx, list) {
  for (const e of list) {
    const t = e.age / e.life;
    ctx.fillStyle = `rgba(255,${Math.floor(180 - 120 * t)},60,${0.8 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * (0.5 + t), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWind(ctx, world) {
  if (Math.abs(world.wind) < 5) return;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = world.wind > 0 ? 'left' : 'right';
  const arrows = world.wind > 0 ? '>>>>>' : '<<<<<';
  ctx.fillText(`${arrows} WIND`, world.wind > 0 ? 24 : world.width - 24, 48);
}
