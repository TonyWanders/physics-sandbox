// Verlet physics core for Tumbleworks: particles, distance constraints, static
// segments (ground, ramps, walls) and circle collisions. No library, just the
// maths, so crates stack, beams bend and snap, towers topple and carts fly.

export const GRAVITY = 1500;

/** Centre of a body's particles. */
function bodyCentreOf(body) {
  let x = 0;
  let y = 0;
  for (const p of body.particles) {
    x += p.x;
    y += p.y;
  }
  return { x: x / body.particles.length, y: y / body.particles.length };
}

let nextBodyId = 1;
let nextParticleId = 1;

/** One point mass. px/py hold the previous position, so velocity is implicit. */
export function makeParticle(x, y, r, opts = {}) {
  return {
    id: nextParticleId,
    x, y, px: x, py: y,
    r,
    pinned: !!opts.pinned,
    mass: opts.mass ?? 1,
    dead: false,
    spin: 0,
    angle: opts.angle ?? 0,
    // Radius used against faces (crate and plank edges): box corners rest on
    // faces with a small radius so stacked crates sit close, while balls and
    // wheels use their full radius and rest exactly on top of what they touch.
    edgeR: opts.edgeR ?? r,
    // Radius used in particle-to-particle contact: box corners barely touch
    // each other as points (their faces do the work), so two stacked crates
    // cannot knife-edge apart on coincident corner circles.
    collideR: opts.collideR ?? r,
    // Sliding friction against static ground: balls and wheels roll almost
    // freely, crates and planks grip.
    friction: opts.friction ?? 0.05,
    // How much of the impact speed survives a bounce: balls stay lively,
    // crates land dead.
    restitution: opts.restitution ?? 0.4,
  };
}

/** A distance link between two particles. breakAt is the strain that snaps it. */
export function makeConstraint(a, b, opts = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    stiff: opts.stiff ?? 1,
    kind: opts.kind ?? 'beam',
    breakAt: opts.breakAt ?? 0,
    broken: false,
  };
}

export class Engine {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.particles = [];
    this.constraints = [];
    this.statics = [];
    this.bodies = [];
    this.effects = [];
    this.shake = 0;
    this.grabbed = null;
    this.grabX = 0;
    this.grabY = 0;
    this.time = 0;
    this.steps = 0;
    this.onBreak = null;
    this.onImpact = null;
  }

  reset(width, height) {
    this.width = width;
    this.height = height;
    this.particles = [];
    this.constraints = [];
    this.statics = [];
    this.bodies = [];
    this.effects = [];
    this.shake = 0;
    this.grabbed = null;
    this.time = 0;
    this.steps = 0;
  }

  /** A fixed floor, ramp or wall the particles rest on. */
  addStatic(x1, y1, x2, y2, kind = 'ground') {
    const seg = { x1, y1, x2, y2, kind };
    this.statics.push(seg);
    return seg;
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addBody(body) {
    body.id = nextBodyId;
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    for (const p of body.particles) p.dead = true;
    for (const c of body.constraints) c.broken = true;
    body.dead = true;
    this.bodies = this.bodies.filter((b) => b !== body);
    this.particles = this.particles.filter((p) => !p.dead);
    this.constraints = this.constraints.filter((c) => !c.broken);
    if (this.grabbed && this.grabbed.dead) this.grabbed = null;
    const centre = bodyCentreOf(body);
    for (const other of this.bodies) {
      if (other.asleep && bodyCentreOf(other) && Math.hypot(bodyCentreOf(other).x - centre.x, bodyCentreOf(other).y - centre.y) < 180) {
        this.wakeBody(other);
      }
    }
  }

  /** Freeze a settled body in place: its particles become pinned, so the
   * solver's own jitter cannot walk a stack apart. */
  sleepBody(body) {
    body.asleep = true;
    for (const p of body.particles) {
      p.pinned = true;
      p.sleepPinned = true;
    }
  }

  /** Let a frozen body move again. */
  wakeBody(body) {
    if (!body.asleep) return;
    body.asleep = false;
    body.settleCount = 0;
    for (const p of body.particles) {
      if (p.sleepPinned) {
        p.pinned = false;
        p.sleepPinned = false;
      }
    }
  }

  /** Wake a frozen body when something fast hits it, or the player grabs it
   * or drags something through it. */
  wakeChecks() {
    for (const body of this.bodies) {
      if (!body.asleep) continue;
      if (this.grabbed && body.particles.includes(this.grabbed)) {
        this.wakeBody(body);
        continue;
      }
      if (this.grabbed && body.particles.some((q) => Math.hypot(q.x - this.grabX, q.y - this.grabY) < 150)) {
        this.wakeBody(body);
        continue;
      }
      for (const p of this.particles) {
        if (p.dead || p.pinned) continue;
        const speed = Math.hypot(p.x - p.px, p.y - p.py) * 60;
        if (speed < 120) continue;
        if (body.particles.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < p.r + 50)) {
          this.wakeBody(body);
          break;
        }
      }
    }
  }

  /** Push every particle inside radius away from (x, y) with the given power. */
  explode(x, y, radius, power) {
    let hit = 0;
    for (const body of this.bodies) {
      if (body.asleep) {
        for (const p of body.particles) {
          if (Math.hypot(p.x - x, p.y - y) < radius + 80) {
            this.wakeBody(body);
            break;
          }
        }
      }
    }
    for (const p of this.particles) {
      if (p.dead || p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.01) {
        const f = (1 - d / radius) * power;
        const nx = dx / d;
        const ny = dy / d;
        p.px -= nx * f;
        p.py -= ny * f - f * 0.35;
        hit += 1;
      }
    }
    this.shake = Math.min(18, 6 + hit * 0.4);
    this.effects.push({ kind: 'blast', x, y, r: 12, max: radius, life: 1 });
    return hit;
  }

  step(dt) {
    this.time += dt;
    this.steps += 1;
    this.wakeChecks();
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s += 1) this.substep(h);
    this.settleSlowBodies();
    for (const e of this.effects) e.life -= dt * 2.2;
    this.effects = this.effects.filter((e) => e.life > 0);
    if (this.shake > 0.2) this.shake *= 0.88;
    else this.shake = 0;
  }

  substep(dt) {
    const damp = 0.995;
    const g = GRAVITY * dt * dt;
    for (const p of this.particles) {
      if (p.dead || p.pinned) continue;
      const vx = (p.x - p.px) * damp;
      const vy = (p.y - p.py) * damp;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
      p.angle += p.spin * dt;
      p.spin *= 0.98;
    }

    if (this.grabbed && !this.grabbed.dead) {
      const p = this.grabbed;
      if (!p.pinned) {
        p.x += (this.grabX - p.x) * 0.35;
        p.y += (this.grabY - p.y) * 0.35;
      }
    }

    this.collideStatics();
    this.collideParticles();
    this.collideEdges();
    for (let i = 0; i < 10; i += 1) this.solveConstraints();
    // Second pass: the solver can drag a corner through a face or the floor
    // in one step, past the reach of the first pass. The guards compare
    // against the position before this substep, so they catch that crossing.
    this.collideStatics();
    this.collideEdges();
    this.breakStrained();
  }

  collideStatics() {
    for (const p of this.particles) {
      if (p.dead || p.pinned) continue;
      for (const s of this.statics) {
        const dx = s.x2 - s.x1;
        const dy = s.y2 - s.y1;
        const len2 = dx * dx + dy * dy;
        const len = Math.sqrt(len2) || 1;
        const tu = len2 === 0 ? 0 : ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
        let t = Math.max(0, Math.min(1, tu));
        const cx = s.x1 + dx * t;
        const cy = s.y1 + dy * t;
        // Tunnelling guard: a constraint can drag a particle clean through a
        // segment in one step, past the reach of the circle test below. If the
        // particle crossed the segment's line since its previous position, put
        // it back on the side it came from. Only inside the segment's span,
        // so things can still fall through the gap beside a floor.
        const sd = ((p.x - s.x1) * dy - (p.y - s.y1) * dx) / len;
        const psd = ((p.px - s.x1) * dy - (p.py - s.y1) * dx) / len;
        if (tu >= 0 && tu <= 1 && sd * psd < 0 && Math.abs(sd) < 60) {
          const sign = psd >= 0 ? 1 : -1;
          const nx = (dy / len) * sign;
          const ny = (-dx / len) * sign;
          p.x = cx + nx * p.r;
          p.y = cy + ny * p.r;
          p.px = p.x;
          p.py = p.y;
          continue;
        }
        let nx = p.x - cx;
        let ny = p.y - cy;
        let d = Math.hypot(nx, ny);
        if (d < p.r) {
          // Push out on the side the particle came from: the raw normal from
          // the segment to the particle points the wrong way once the particle
          // has sunk even slightly past the line, and would shove it through.
          // The side is the previous position's side; when that is exactly on
          // the line (a part spawned resting on the floor), the step's own
          // motion says which side it came from.
          let ux = dy / len;
          let uy = -dx / len;
          let side = 0;
          if (psd !== 0) side = psd > 0 ? 1 : -1;
          else {
            const vSd = ((p.x - p.px) * dy - (p.y - p.py) * dx) / len;
            side = vSd < 0 ? 1 : vSd > 0 ? -1 : 1;
          }
          if (side < 0) {
            ux = -ux;
            uy = -uy;
          }
          if (d > 0.0001) {
            nx = ux;
            ny = uy;
          } else {
            nx = ux;
            ny = uy;
            d = 0;
          }
          const push = Math.min(p.r - d, 3);
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          // Move the previous position along with the push, so the correction
          // itself adds no velocity: a part resting on the floor must not pop.
          p.x += nx * push;
          p.y += ny * push;
          p.px += nx * push;
          p.py += ny * push;
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            const impact = -vn;
            if (impact > 6 && this.onImpact) this.onImpact(p, impact, cx, cy);
            const keep = p.restitution ?? 0.4;
            p.px += nx * vn * (1 - keep);
            p.py += ny * vn * (1 - keep);
            p.px += (vx - nx * vn) * (p.friction ?? 0.02);
            p.py += (vy - ny * vn) * (p.friction ?? 0.02);
          }
        }
      }
      if (p.x < p.r) { p.x = p.r; }
      if (p.x > this.width - p.r) { p.x = this.width - p.r; }
      if (p.y > this.height - p.r) {
        p.y = this.height - p.r;
        p.py = p.y;
      }
    }
  }

  collideParticles() {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i += 1) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j += 1) {
        const b = ps[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = (a.collideR ?? a.r) + (b.collideR ?? b.r);
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = Math.min(min - d, 3);
        const am = a.pinned ? 0 : 1 / a.mass;
        const bm = b.pinned ? 0 : 1 / b.mass;
        const sum = am + bm;
        if (sum === 0) continue;
        const pushA = (overlap * am) / sum;
        const pushB = (overlap * bm) / sum;
        a.x -= nx * pushA;
        a.y -= ny * pushA;
        a.px -= nx * pushA;
        a.py -= ny * pushA;
        b.x += nx * pushB;
        b.y += ny * pushB;
        b.px += nx * pushB;
        b.py += ny * pushB;
        // Friction: damp the relative tangential velocity. (Velocity is
        // position minus previous position, so slowing a particle along a
        // direction means moving its previous position that way.)
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const tx = -ny;
        const ty = nx;
        const vt = (rvx * tx + rvy * ty) * 0.03;
        a.px -= tx * vt;
        a.py -= ty * vt;
        b.px += tx * vt;
        b.py += ty * vt;
      }
    }
  }

  /** Flat faces: a particle resting on a crate, chassis, plank or beam meets the
   * face, not just its corner points, so stacks stand instead of knife-edging. */
  bodyEdges(body) {
    const p = body.particles;
    if (body.kind === 'crate' || body.kind === 'cart') {
      const c = body.kind === 'cart' ? body.chassis : p;
      return [[c[0], c[1]], [c[1], c[2]], [c[2], c[3]], [c[3], c[0]]];
    }
    if (body.kind === 'plank' || body.kind === 'beam') return [[p[0], p[1]]];
    return [];
  }

  collideEdges() {
    for (const body of this.bodies) {
      if (body.dead) continue;
      const edges = this.bodyEdges(body);
      if (edges.length === 0) continue;
      for (const [a, b] of edges) {
        if (a.dead || b.dead) continue;
        for (const p of this.particles) {
          if (p.dead || p.pinned) continue;
          if (body.particles.includes(p)) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len2 = dx * dx + dy * dy;
          if (len2 < 0.0001) continue;
          const elen = Math.sqrt(len2);
          const tu = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
          // Tunnelling guard, as in collideStatics: a corner dragged through
          // a face in one step is put back on the side it came from.
          if (tu >= 0 && tu <= 1) {
            const sd = ((p.x - a.x) * dy - (p.y - a.y) * dx) / elen;
            const psd = ((p.px - a.x) * dy - (p.py - a.y) * dx) / elen;
            if (sd * psd < 0 && Math.abs(sd) < 40) {
              const sign = psd >= 0 ? 1 : -1;
              const nx = (dy / elen) * sign;
              const ny = (-dx / elen) * sign;
              const tt = Math.max(0, Math.min(1, tu));
              const er = p.edgeR ?? p.r;
              p.x = a.x + dx * tt + nx * er;
              p.y = a.y + dy * tt + ny * er;
              continue;
            }
          }
          let t = Math.max(0, Math.min(1, tu));
          const cx = a.x + dx * t;
          const cy = a.y + dy * t;
          let nx = p.x - cx;
          let ny = p.y - cy;
          const d = Math.hypot(nx, ny);
          const er = p.edgeR ?? p.r;
          if (d >= er || d < 0.0001) continue;
          nx /= d;
          ny /= d;
          // Push out of the body, never into it: a particle that sank just
          // inside a face must come back out the side it entered from.
          let ccx = 0;
          let ccy = 0;
          for (const q of body.particles) {
            ccx += q.x;
            ccy += q.y;
          }
          ccx /= body.particles.length;
          ccy /= body.particles.length;
          if (nx * (p.x - ccx) + ny * (p.y - ccy) < 0) {
            nx = -nx;
            ny = -ny;
          }
          const pen = Math.min(er - d, 3);
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          // Move the previous position along with the push, so the correction
          // itself adds no velocity.
          p.x += nx * pen * 0.95;
          p.y += ny * pen * 0.95;
          p.px += nx * pen * 0.95;
          p.py += ny * pen * 0.95;
          // Only a small share of the load goes into the face's own endpoints:
          // enough that a bridge sags and a beam can snap under a cart, but
          // not so much that a resting stack walks itself apart.
          const pushA = pen * 0.05 * (1 - t);
          const pushB = pen * 0.05 * t;
          if (!a.pinned) {
            a.x -= nx * pushA;
            a.y -= ny * pushA;
            a.px -= nx * pushA;
            a.py -= ny * pushA;
          }
          if (!b.pinned) {
            b.x -= nx * pushB;
            b.y -= ny * pushB;
            b.px -= nx * pushB;
            b.py -= ny * pushB;
          }
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            const keep = p.restitution ?? 0.4;
            p.px += nx * vn * (1 - keep);
            p.py += ny * vn * (1 - keep);
          }
          // Grip on the face: damp the particle's slide along the face, so a
          // crate resting on another crate stays put instead of skating off.
          // Wheels and balls roll almost freely here, as they do on the floor.
          const tx = -ny;
          const ty = nx;
          const vt = vx * tx + vy * ty;
          p.px += tx * vt * (p.friction ?? 0.05);
          p.py += ty * vt * (p.friction ?? 0.05);
        }
      }
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const a = c.a;
      const b = c.b;
      if (a.dead || b.dead) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.0001) continue;
      const diff = ((d - c.rest) / d) * c.stiff;
      const am = a.pinned ? 0 : 1 / a.mass;
      const bm = b.pinned ? 0 : 1 / b.mass;
      const sum = am + bm;
      if (sum === 0) continue;
      const offA = (diff * am) / sum;
      const offB = (diff * bm) / sum;
      a.x += dx * offA;
      a.y += dy * offA;
      b.x -= dx * offB;
      b.y -= dy * offB;
    }
  }

  breakStrained() {
    for (const c of this.constraints) {
      if (c.broken || c.breakAt <= 0) continue;
      const a = c.a;
      const b = c.b;
      if (a.dead || b.dead) continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const strain = Math.abs(d - c.rest) / c.rest;
      if (strain > c.breakAt) {
        c.broken = true;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        this.effects.push({ kind: 'snap', x: mx, y: my, r: 4, max: 26, life: 1 });
        if (this.onBreak) this.onBreak(c, mx, my);
      }
    }
    if (this.constraints.some((c) => c.broken)) {
      this.constraints = this.constraints.filter((c) => !c.broken);
    }
  }

  /** Let a nearly still crate settle: once it has been quiet for ten steps,
   * kill almost all of its remaining motion, so the solver's own jitter
   * cannot grow into a slide. A crate that is falling, rolling, thrown or
   * grabbed never counts as quiet, so it keeps its full speed. */
  settleSlowBodies() {
    for (const body of this.bodies) {
      if (body.dead || body.kind !== 'crate') continue;
      if (this.grabbed && body.particles.includes(this.grabbed)) {
        body.settleCount = 0;
        continue;
      }
      let maxSpeed = 0;
      for (const p of body.particles) {
        if (p.dead || p.pinned) continue;
        maxSpeed = Math.max(maxSpeed, Math.hypot(p.x - p.px, p.y - p.py) * 60);
      }
      if (maxSpeed < 100) body.settleCount = (body.settleCount ?? 0) + 1;
      else body.settleCount = 0;
      if ((body.settleCount ?? 0) >= 10) {
        const userPinned = body.particles.some((p) => p.pinned && !p.sleepPinned);
        if (!userPinned) this.sleepBody(body);
        for (const p of body.particles) {
          if (p.dead || p.pinned) continue;
          p.px += (p.x - p.px) * 0.9;
          p.py += (p.y - p.py) * 0.9;
        }
      }
    }
  }

  /** Nearest live particle within maxDist of (x, y), or null. */
  nearestParticle(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.particles) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** The body whose particle is nearest (x, y), within maxDist. */
  bodyNear(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const b of this.bodies) {
      for (const p of b.particles) {
        if (p.dead) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
    }
    return best;
  }
}
