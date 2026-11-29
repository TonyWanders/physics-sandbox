// Deterministic screenshot scenes. Each one builds with the game's own spawn
// functions, plays the real physics forward a fixed number of steps, then
// freezes, so the frame is exactly what a player sees mid-game and the same
// seed always gives the same frame.
import { mulberry32 } from './random.js';
import { spawnBall, spawnBeam, spawnCart, spawnCrate, spawnPlank, PALETTE } from './shapes.js';
import { CHALLENGES } from './levels.js';

const STEP = 1 / 60;

function run(engine, seconds, drive = false) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) {
    // Drive the self-driving carts, as the game loop does, only when the
    // scene asks for it: a staged cart otherwise only rolls by gravity and
    // never reaches the ramp's end, so the flight scene showed it parked
    // on the ramp instead of flying. (The bridge scenes stage the cart
    // standing on its bridge, so they do not drive.)
    if (drive) {
      for (const body of engine.bodies) {
        if (body.kind !== 'cart' || !body.autoDrive) continue;
        for (const w of body.wheels) {
          const vx = w.x - w.px;
          if (vx < 6.5) w.px -= 0.4;
        }
      }
    }
    engine.step(STEP);
  }
}

function floorY(h) {
  return h - 110;
}

/** Cover: a plank bridge sags under the cart while balls bounce nearby. */
function stageCover(ctx) {
  const { engine, W, H } = ctx;
  const challenge = CHALLENGES[0];
  const setup = challenge.setup(engine, W, H, mulberry32(11));
  const y = setup.groundY;
  for (let x = 520; x < 800; x += 68) {
    spawnPlank(engine, x, y - 26, x + 72, y - 26);
  }
  spawnBeam(engine, 520, y - 44, 660, y - 44);
  spawnBeam(engine, 660, y - 44, 800, y - 44);
  spawnBall(engine, 300, y - 260, 20, PALETTE.ball[5]);
  spawnCrate(engine, 880, y - 90, 46, PALETTE.crate[1]);
  spawnCrate(engine, 880, y - 140, 46, PALETTE.crate[2]);
  spawnCrate(engine, 926, y - 90, 46, PALETTE.crate[0]);
  run(engine, 2.6);
  ctx.hud({ challenge: challenge.name, score: 120, progress: 0.55, message: 'The bridge holds. The cart is crossing.' });
  return { flag: { x: 830, y } };
}

/** Collapse: a blast under the tower, crates tumbling mid-air. */
function stageCollapse(ctx) {
  const { engine, W, H } = ctx;
  const challenge = CHALLENGES[1];
  challenge.setup(engine, W, H, mulberry32(23));
  const y = floorY(H);
  run(engine, 1.0);
  engine.explode(820, y - 60, 210, 42);
  run(engine, 0.85);
  ctx.hud({ challenge: challenge.name, score: 340, progress: 0.72, message: 'Boom. The tower is coming down.' });
  return {};
}

/** Flight: the cart launches off a ramp and hangs in the air over the gap. */
function stageFlight(ctx) {
  const { engine, W, H } = ctx;
  const y = floorY(H);
  engine.addStatic(0, y, 560, y, 'ground');
  engine.addStatic(900, y, W, y, 'ground');
  engine.addStatic(100, y - 230, 450, y - 30, 'ramp');
  engine.addStatic(450, y - 30, 600, y - 90, 'ramp');
  const cart = spawnCart(engine, 150, y - 380, 1);
  cart.autoDrive = true;
  spawnBall(engine, 620, y - 300, 18, PALETTE.ball[2]);
  spawnBall(engine, 700, y - 200, 16, PALETTE.ball[0]);
  spawnCrate(engine, 1000, y - 90, 46, PALETTE.crate[1]);
  spawnCrate(engine, 1000, y - 140, 46, PALETTE.crate[0]);
  spawnCrate(engine, 1046, y - 90, 46, PALETTE.crate[2]);
  run(engine, 1.4, true);
  ctx.hud({ challenge: 'Free play: launch ramp', score: 210, progress: 0.8, message: 'Air time. The cart is flying over the gap.' });
  return { flag: { x: 930, y } };
}

/** Build: a finished beam bridge, the cart crossing it, a tower on the far side. */
function stageBuild(ctx) {
  const { engine, W, H } = ctx;
  const challenge = CHALLENGES[0];
  const setup = challenge.setup(engine, W, H, mulberry32(31));
  const y = setup.groundY;
  for (let x = 520; x < 800; x += 56) {
    spawnBeam(engine, x, y - 30, x + 58, y - 30);
  }
  spawnPlank(engine, 520, y - 52, 660, y - 52);
  spawnPlank(engine, 660, y - 52, 800, y - 52);
  spawnBall(engine, 240, y - 240, 18, PALETTE.ball[3]);
  spawnCrate(engine, 900, y - 90, 46, PALETTE.crate[0]);
  spawnCrate(engine, 900, y - 140, 46, PALETTE.crate[1]);
  spawnCrate(engine, 946, y - 90, 46, PALETTE.crate[2]);
  spawnCrate(engine, 923, y - 190, 46, PALETTE.crate[1]);
  run(engine, 1.8);
  ctx.hud({ challenge: challenge.name, score: 480, progress: 0.9, message: 'Built it, drove it. The bridge holds.' });
  return { flag: { x: 830, y } };
}

const SCENES = { cover: stageCover, collapse: stageCollapse, flight: stageFlight, build: stageBuild };

/**
 * Set the world to the named scene and return what the renderer should draw
 * over it (basket, finish flag). Unknown names stage the cover scene.
 */
export function stageShot(name, ctx) {
  const stage = SCENES[name] || SCENES.cover;
  ctx.engine.reset(ctx.W, ctx.H);
  return stage(ctx);
}
