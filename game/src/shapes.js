// Builders: every spawnable part is a body of verlet particles and constraints,
// so crates stack, planks bend, beams snap and carts roll with real weight.
import { makeConstraint, makeParticle } from './engine.js';

export const PALETTE = {
  crate: ['#e07840', '#d96a2e', '#c85a1e'],
  crateDark: '#8a3d16',
  ball: ['#e84a5f', '#f2a541', '#3fa7d6', '#7bc950', '#9b5de5', '#f15bb5'],
  plank: '#c98f4a',
  plankDark: '#8a5a24',
  beam: '#5b7fa6',
  beamDark: '#33506e',
  wheel: '#2e2a26',
  hub: '#f2a541',
  cart: '#e84a5f',
};

function link(engine, body, a, b, opts) {
  const c = makeConstraint(a, b, opts);
  engine.addConstraint(c);
  body.constraints.push(c);
  return c;
}

function finish(engine, body) {
  for (const p of body.particles) engine.addParticle(p);
  return engine.addBody(body);
}

/** A square crate, four corner particles with edge and diagonal links. */
export function spawnCrate(engine, x, y, size = 46, color = null) {
  const h = size / 2;
  const corners = [
    makeParticle(x - h, y - h, 7, { mass: 2, edgeR: 3, collideR: 0.5, friction: 0.3, restitution: 0.25 }),
    makeParticle(x + h, y - h, 7, { mass: 2, edgeR: 3, collideR: 0.5, friction: 0.3, restitution: 0.25 }),
    makeParticle(x + h, y + h, 7, { mass: 2, edgeR: 3, collideR: 0.5, friction: 0.3, restitution: 0.25 }),
    makeParticle(x - h, y + h, 7, { mass: 2, edgeR: 3, collideR: 0.5, friction: 0.3, restitution: 0.25 }),
  ];
  const body = {
    kind: 'crate', size, color: color || PALETTE.crate[0],
    particles: corners, constraints: [], homeX: x, homeY: y,
  };
  link(engine, body, corners[0], corners[1], { stiff: 1 });
  link(engine, body, corners[1], corners[2], { stiff: 1 });
  link(engine, body, corners[2], corners[3], { stiff: 1 });
  link(engine, body, corners[3], corners[0], { stiff: 1 });
  link(engine, body, corners[0], corners[2], { stiff: 1 });
  link(engine, body, corners[1], corners[3], { stiff: 1 });
  return finish(engine, body);
}

/** A bouncy ball, one particle with a big radius. */
export function spawnBall(engine, x, y, r = 20, color = null) {
  const p = makeParticle(x, y, r, { mass: 1.4, friction: 0.002, restitution: 0.65 });
  const body = {
    kind: 'ball', size: r * 2, color: color || PALETTE.ball[0],
    particles: [p], constraints: [], homeX: x, homeY: y,
  };
  return finish(engine, body);
}

/** A wooden plank between two points, flexible under load. */
export function spawnPlank(engine, x1, y1, x2, y2) {
  const a = makeParticle(x1, y1, 6, { mass: 1 });
  const b = makeParticle(x2, y2, 6, { mass: 1 });
  const body = {
    kind: 'plank', size: Math.hypot(x2 - x1, y2 - y1), color: PALETTE.plank,
    particles: [a, b], constraints: [], homeX: (x1 + x2) / 2, homeY: (y1 + y2) / 2,
  };
  link(engine, body, a, b, { stiff: 0.9, kind: 'plank', breakAt: 0.22 });
  return finish(engine, body);
}

/** A steel beam between two points, stiff but it snaps under too much strain. */
export function spawnBeam(engine, x1, y1, x2, y2) {
  const a = makeParticle(x1, y1, 6, { mass: 1.2 });
  const b = makeParticle(x2, y2, 6, { mass: 1.2 });
  const body = {
    kind: 'beam', size: Math.hypot(x2 - x1, y2 - y1), color: PALETTE.beam,
    particles: [a, b], constraints: [], homeX: (x1 + x2) / 2, homeY: (y1 + y2) / 2,
  };
  link(engine, body, a, b, { stiff: 1, kind: 'beam', breakAt: 0.12 });
  return finish(engine, body);
}

/** A wheel that rolls, with spokes that spin as it moves. */
export function spawnWheel(engine, x, y, r = 18) {
  const p = makeParticle(x, y, r, { mass: 1.6, friction: 0.002 });
  const body = {
    kind: 'wheel', size: r * 2, color: PALETTE.wheel,
    particles: [p], constraints: [], homeX: x, homeY: y,
  };
  return finish(engine, body);
}

/** A little cart: a crate chassis on two wheels, ready to roll and fly. */
export function spawnCart(engine, x, y, dir = 1) {
  const w = 64;
  const h = 30;
  const chassis = [
    makeParticle(x - w / 2, y - h / 2, 6, { mass: 2, edgeR: 3, collideR: 0.5 }),
    makeParticle(x + w / 2, y - h / 2, 6, { mass: 2, edgeR: 3, collideR: 0.5 }),
    makeParticle(x + w / 2, y + h / 2, 6, { mass: 2, edgeR: 3, collideR: 0.5 }),
    makeParticle(x - w / 2, y + h / 2, 6, { mass: 2, edgeR: 3, collideR: 0.5 }),
  ];
  const wheelL = makeParticle(x - w / 2 + 8, y + h / 2 + 16, 16, { mass: 1.6, friction: 0.002 });
  const wheelR = makeParticle(x + w / 2 - 8, y + h / 2 + 16, 16, { mass: 1.6, friction: 0.002 });
  const body = {
    kind: 'cart', size: w, color: PALETTE.cart, dir,
    particles: [...chassis, wheelL, wheelR], constraints: [], homeX: x, homeY: y,
    wheels: [wheelL, wheelR], chassis,
  };
  link(engine, body, chassis[0], chassis[1], { stiff: 1 });
  link(engine, body, chassis[1], chassis[2], { stiff: 1 });
  link(engine, body, chassis[2], chassis[3], { stiff: 1 });
  link(engine, body, chassis[3], chassis[0], { stiff: 1 });
  link(engine, body, chassis[0], chassis[2], { stiff: 1 });
  link(engine, body, chassis[1], chassis[3], { stiff: 1 });
  link(engine, body, chassis[3], wheelL, { stiff: 0.7, kind: 'axle' });
  link(engine, body, chassis[2], wheelR, { stiff: 0.7, kind: 'axle' });
  link(engine, body, wheelL, wheelR, { stiff: 0.4, kind: 'axle' });
  return finish(engine, body);
}

/** A stack of crates, rows high, centred on x, sitting on baseY. */
export function spawnTower(engine, x, baseY, rows = 5, rng = null) {
  const size = 46;
  const bodies = [];
  for (let row = 0; row < rows; row += 1) {
    const count = row === rows - 1 ? 1 : 2;
    for (let i = 0; i < count; i += 1) {
      const cx = x + (i - (count - 1) / 2) * (size + 2);
      const cy = baseY - size / 2 - row * (size + 3);
      const color = PALETTE.crate[row % PALETTE.crate.length];
      bodies.push(spawnCrate(engine, cx, cy, size, color));
    }
  }
  if (rng) {
    // Parked clear of the tower (160 px): the ball at 90 px fell close
    // enough to wake the sleeping crates as it dropped, and the stack
    // walked apart on its own. At 160 px it never wakes them, so the
    // tower stands until a ball, a blast or a grab hits it.
    bodies.push(spawnBall(engine, x + 160, baseY - 160, 18, PALETTE.ball[3]));
  }
  // A built tower starts at rest, so its crates start asleep: they stand
  // until a ball, a blast or a grab wakes them, instead of walking apart
  // while they settle.
  for (const b of bodies) {
    if (b.kind === 'crate') engine.sleepBody(b);
  }
  return bodies;
}

/** A rope bridge of planks across a gap, pinned at both ends. */
export function spawnBridge(engine, x1, x2, y, links = 6) {
  const bodies = [];
  const step = (x2 - x1) / links;
  let prev = null;
  for (let i = 0; i <= links; i += 1) {
    const x = x1 + step * i;
    const p = makeParticle(x, y, 6, { mass: 1, pinned: i === 0 || i === links });
    const body = {
      kind: 'joint', size: 0, color: PALETTE.beam,
      particles: [p], constraints: [], homeX: x, homeY: y,
    };
    finish(engine, body);
    bodies.push(body);
    if (prev) {
      const c = makeConstraint(prev.particles[0], p, { stiff: 0.9, kind: 'rope', breakAt: 0.35 });
      engine.addConstraint(c);
      body.constraints.push(c);
      prev.constraints.push(c);
    }
    prev = body;
  }
  return bodies;
}

/** Centre of a body, for scoring and labels. */
export function bodyCentre(body) {
  let x = 0;
  let y = 0;
  for (const p of body.particles) {
    x += p.x;
    y += p.y;
  }
  return { x: x / body.particles.length, y: y / body.particles.length };
}

/** How far a body has moved from where it was built. */
export function bodyDrift(body) {
  const c = bodyCentre(body);
  return Math.hypot(c.x - body.homeX, c.y - body.homeY);
}
