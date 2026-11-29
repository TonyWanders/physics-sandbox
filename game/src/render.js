// Drawing: sky, ground and every body, with weight in the colours, dust on
// impact, shake on a blast and confetti when a challenge is won.
import { PALETTE } from './shapes.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function sky(ctx, w, h, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7ec8f2');
  g.addColorStop(0.55, '#bfe6f7');
  g.addColorStop(1, '#ffe9b8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(w - 130, 92, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
  ctx.beginPath();
  ctx.arc(w - 130, 92, 66, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + time * 12) % (w + 260)) - 130;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 42, cy + 8, 44, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 44, cy + 8, 40, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#8fc97e';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, h * 0.62 - Math.sin(x * 0.006 + 1.2) * 26 - 14);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#79b468';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, h * 0.72 - Math.sin(x * 0.004 + 4.0) * 20 - 8);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, engine) {
  for (const s of engine.statics) {
    if (s.kind === 'wall') continue;
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy);
    const nx = -dy / (len || 1);
    const ny = dx / (len || 1);
    ctx.strokeStyle = s.kind === 'ramp' ? '#a06a35' : s.kind === 'board' ? '#7a4a21' : '#6b4a2b';
    ctx.lineWidth = s.kind === 'ramp' ? 12 : s.kind === 'board' ? 10 : 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    if (s.kind === 'ground') {
      ctx.strokeStyle = '#5da244';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.x1 + nx * 6, s.y1 + ny * 6);
      ctx.lineTo(s.x2 + nx * 6, s.y2 + ny * 6);
      ctx.stroke();
    }
    if (s.kind === 'ramp') {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let t = 0.15; t < 1; t += 0.15) {
        const x = s.x1 + dx * t;
        const y = s.y1 + dy * t;
        ctx.beginPath();
        ctx.moveTo(x - nx * 5, y - ny * 5);
        ctx.lineTo(x + nx * 5, y + ny * 5);
        ctx.stroke();
      }
    }
  }
}

function drawCrate(ctx, body) {
  const p = body.particles;
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath();
  ctx.fillStyle = body.color;
  ctx.fill();
  ctx.strokeStyle = PALETTE.crateDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  ctx.lineTo(p[2].x, p[2].y);
  ctx.moveTo(p[1].x, p[1].y);
  ctx.lineTo(p[3].x, p[3].y);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (const q of p) {
    ctx.beginPath();
    ctx.arc(q.x, q.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, body) {
  const p = body.particles[0];
  const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, body.color);
  g.addColorStop(1, shade(body.color, -40));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawBeam(ctx, body, pinned) {
  const a = body.particles[0];
  const b = body.particles[1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const half = body.kind === 'beam' ? 7 : 5;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * half, a.y + ny * half);
  ctx.lineTo(b.x + nx * half, b.y + ny * half);
  ctx.lineTo(b.x - nx * half, b.y - ny * half);
  ctx.lineTo(a.x - nx * half, a.y - ny * half);
  ctx.closePath();
  ctx.fillStyle = body.color;
  ctx.fill();
  ctx.strokeStyle = body.kind === 'beam' ? PALETTE.beamDark : PALETTE.plankDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * (half - 3), a.y + ny * (half - 3));
  ctx.lineTo(b.x + nx * (half - 3), b.y + ny * (half - 3));
  ctx.stroke();
  for (const q of [a, b]) {
    ctx.fillStyle = pinned && q.pinned ? '#ffd94d' : '#2e2a26';
    ctx.beginPath();
    ctx.arc(q.x, q.y, pinned && q.pinned ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (pinned && q.pinned) {
      ctx.strokeStyle = '#8a6d00';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawWheel(ctx, body) {
  const p = body.particles[0];
  ctx.fillStyle = body.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#141210';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#f2a541';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = p.angle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * (p.r - 3), p.y + Math.sin(a) * (p.r - 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#f2a541';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCart(ctx, body) {
  const c = body.chassis;
  ctx.beginPath();
  ctx.moveTo(c[0].x, c[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(c[i].x, c[i].y);
  ctx.closePath();
  ctx.fillStyle = body.color;
  ctx.fill();
  ctx.strokeStyle = '#7d1f2b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  const cx = (c[0].x + c[1].x + c[2].x + c[3].x) / 4;
  const cy = (c[0].y + c[1].y + c[2].y + c[3].y) / 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();
  for (const w of body.wheels) drawWheel(ctx, { particles: [w] });
  const topX = (c[0].x + c[1].x) / 2;
  const topY = (c[0].y + c[1].y) / 2;
  ctx.strokeStyle = '#2e2a26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(topX, topY);
  ctx.lineTo(topX, topY - 26);
  ctx.stroke();
  const wave = Math.sin(Date.now() / 240) * 3;
  ctx.fillStyle = '#3fa7d6';
  ctx.beginPath();
  ctx.moveTo(topX, topY - 26);
  ctx.lineTo(topX + 22, topY - 20 + wave);
  ctx.lineTo(topX, topY - 13);
  ctx.closePath();
  ctx.fill();
}

function drawJoint(ctx, body) {
  const p = body.particles[0];
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6d00';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawEffects(ctx, engine) {
  for (const e of engine.effects) {
    if (e.kind === 'blast') {
      ctx.strokeStyle = `rgba(255, 150, 40, ${e.life})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + (1 - e.life) * e.max, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 200, 80, ${e.life * 0.6})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + (1 - e.life) * e.max * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'snap') {
      ctx.strokeStyle = `rgba(255, 255, 255, ${e.life})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + (1 - e.life) * e.max, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'dust') {
      ctx.fillStyle = `rgba(190, 170, 130, ${e.life * 0.7})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + (1 - e.life) * 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'confetti') {
      ctx.fillStyle = e.color;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rot || 0);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
  }
}

/** Draw the basket target for the launch challenge. */
export function drawBasket(ctx, basket) {
  if (!basket) return;
  ctx.strokeStyle = '#8a3d16';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(basket.x, basket.y);
  ctx.lineTo(basket.x, basket.y + basket.h);
  ctx.lineTo(basket.x + basket.w, basket.y + basket.h);
  ctx.lineTo(basket.x + basket.w, basket.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138, 61, 22, 0.5)';
  ctx.lineWidth = 2;
  for (let x = basket.x + 14; x < basket.x + basket.w; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, basket.y + 4);
    ctx.lineTo(x - 8, basket.y + basket.h - 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#e84a5f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BASKET', basket.x + basket.w / 2, basket.y - 10);
}

/** Draw the finish flag for the bridge challenge. */
export function drawFlag(ctx, x, y) {
  ctx.strokeStyle = '#2e2a26';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 52);
  ctx.stroke();
  ctx.fillStyle = '#7bc950';
  ctx.beginPath();
  ctx.moveTo(x, y - 52);
  ctx.lineTo(x + 34, y - 42);
  ctx.lineTo(x, y - 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e2a26';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH', x + 2, y + 22);
}

export function render(ctx, engine, w, h, opts = {}) {
  ctx.save();
  if (engine.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * engine.shake, (Math.random() - 0.5) * engine.shake);
  }
  sky(ctx, w, h, engine.time);
  drawGround(ctx, engine);
  if (opts.basket) drawBasket(ctx, opts.basket);
  if (opts.flag) drawFlag(ctx, opts.flag.x, opts.flag.y);
  for (const body of engine.bodies) {
    if (body.dead) continue;
    if (body.kind === 'crate') drawCrate(ctx, body);
    else if (body.kind === 'ball') drawBall(ctx, body);
    else if (body.kind === 'plank' || body.kind === 'beam') drawBeam(ctx, body, true);
    else if (body.kind === 'wheel') drawWheel(ctx, body);
    else if (body.kind === 'cart') drawCart(ctx, body);
    else if (body.kind === 'joint') drawJoint(ctx, body);
  }
  if (engine.grabbed && !engine.grabbed.dead) {
    const p = engine.grabbed;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(engine.grabX, engine.grabY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(engine.grabX, engine.grabY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e2a26';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  drawEffects(ctx, engine);
  ctx.restore();
}

export { roundRect };
