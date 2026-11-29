// The three challenges: each one sets up a scene, then measures progress from
// the live physics, so a bridge that holds or a tower that falls is real.
import { spawnBall, spawnCart, spawnTower, PALETTE } from './shapes.js';

function floorY(h) {
  return h - 110;
}

/** Static ground for a level: left floor, right floor, and the gap between. */
export function buildGround(engine, w, h, gap) {
  const y = floorY(h);
  engine.addStatic(0, y, gap.x1, y, 'ground');
  engine.addStatic(gap.x2, y, w, y, 'ground');
  engine.addStatic(0, 0, 0, h, 'wall');
  engine.addStatic(w, 0, w, h, 'wall');
  return y;
}

export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    brief: 'Span the gap with planks and beams, then drive the cart across. A bridge that sags too far snaps.',
    setup(engine, w, h, rng) {
      const gap = { x1: 520, x2: 800 };
      const y = buildGround(engine, w, h, gap);
      engine.addStatic(60, y - 90, 260, y - 90, 'ramp');
      const cart = spawnCart(engine, 150, y - 120, 1);
      cart.autoDrive = true;
      spawnBall(engine, 420, y - 180, 18, PALETTE.ball[1]);
      return { gap, groundY: y, cart, targetX: gap.x2 + 60 };
    },
    progress(engine, ctx) {
      const c = ctx.cart;
      const cx = (c.particles[0].x + c.particles[1].x) / 2;
      const span = ctx.targetX - 150;
      const done = cx >= ctx.targetX;
      return { value: Math.max(0, Math.min(1, (cx - 150) / span)), done };
    },
    doneText: 'The cart crossed the gap. Bridge held, driver happy.',
  },
  {
    id: 'tower',
    name: 'Topple the Tower',
    brief: 'Knock the tower down with balls, crates and blasts. Every crate that tumbles counts.',
    setup(engine, w, h, rng) {
      const gap = { x1: 0, x2: 0 };
      const y = buildGround(engine, w, h, gap);
      const tower = spawnTower(engine, 820, y, 5, rng);
      const crates = tower.filter((b) => b.kind === 'crate');
      spawnBall(engine, 300, y - 200, 22, PALETTE.ball[0]);
      spawnBall(engine, 380, y - 320, 18, PALETTE.ball[2]);
      return { gap, groundY: y, crates, startY: y };
    },
    progress(engine, ctx) {
      let fallen = 0;
      for (const b of ctx.crates) {
        const cy = (b.particles[0].y + b.particles[2].y) / 2;
        const drift = Math.hypot(
          (b.particles[0].x + b.particles[2].x) / 2 - b.homeX,
          cy - b.homeY,
        );
        if (drift > 70 || cy > ctx.groundY - 20) fallen += 1;
      }
      const value = ctx.crates.length === 0 ? 0 : fallen / ctx.crates.length;
      return { value, done: value >= 0.8 };
    },
    doneText: 'The tower is down. Demolition complete.',
  },
  {
    id: 'launch',
    name: 'Launch the Basket',
    brief: 'Build a ramp, roll a ball down it and land it in the basket. Mind the bounce.',
    setup(engine, w, h, rng) {
      const gap = { x1: 0, x2: 0 };
      const y = buildGround(engine, w, h, gap);
      engine.addStatic(100, y - 260, 430, y - 120, 'ramp');
      const ball = spawnBall(engine, 180, y - 330, 20, PALETTE.ball[4]);
      // The basket sits where the default ramp's ball actually stops: the
      // ball rolls to x=918 and no further (the solver's damping eats its
      // speed on the flat), so at 930 it stopped 12 px short and the
      // challenge could never complete. At 900 it lands with room to spare.
      const basket = { x: 900, y: y - 46, w: 130, h: 46 };
      engine.addStatic(1090, y - 44, 1090, y, 'board');
      return { gap, groundY: y, ball, basket };
    },
    progress(engine, ctx) {
      const p = ctx.ball.particles[0];
      const b = ctx.basket;
      const inside = p.x > b.x && p.x < b.x + b.w && p.y > b.y - 10 && p.y < b.y + b.h;
      const near = Math.max(0, 1 - Math.hypot(p.x - (b.x + b.w / 2), p.y - b.y) / 700);
      return { value: inside ? 1 : near * 0.85, done: inside };
    },
    doneText: 'Nothing but net. The ball is in the basket.',
  },
];

/** Stars for a finished challenge: fewer parts and less time earn more. */
export function starsFor(partsUsed, seconds) {
  if (partsUsed <= 6 && seconds <= 60) return 3;
  if (partsUsed <= 12 && seconds <= 120) return 2;
  return 1;
}
