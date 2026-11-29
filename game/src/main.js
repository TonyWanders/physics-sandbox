// Tumbleworks: build, break, launch. Bootstrap, game loop, challenges, HUD
// and the deterministic screenshot mode (?shot=cover|collapse|flight|build).
import { Engine } from './engine.js';
import { CHALLENGES, starsFor } from './levels.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { mulberry32 } from './random.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx2d = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const engine = new Engine(1280, 800);
const state = {
  challengeIndex: 0,
  setup: null,
  score: 0,
  stars: 0,
  playerParts: 0,
  startTime: Date.now(),
  done: false,
  paused: false,
  muted: false,
  confetti: [],
  lastThud: 0,
  flag: null,
  basket: null,
};

let W = 1280;
let H = 800;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const $ = (id) => document.getElementById(id);

function setBanner(text) {
  const el = $('banner');
  if (el) el.textContent = text;
}

function updateHud(progress, message) {
  $('challenge-name').textContent = CHALLENGES[state.challengeIndex].name;
  $('score').textContent = String(state.score);
  $('stars').textContent = '★'.repeat(state.stars) + '☆'.repeat(Math.max(0, 3 - state.stars));
  $('parts').textContent = String(engine.bodies.length);
  const pct = Math.round((progress ?? 0) * 100);
  $('progress-fill').style.width = `${pct}%`;
  $('progress-label').textContent = state.done ? 'Done!' : `${pct}%`;
  if (message) setBanner(message);
}

function loadChallenge(index, silent) {
  state.challengeIndex = index;
  state.setup = null;
  state.score = 0;
  state.stars = 0;
  state.playerParts = 0;
  state.startTime = Date.now();
  state.done = false;
  state.confetti = [];
  state.flag = null;
  state.basket = null;
  engine.reset(W, H);
  const challenge = CHALLENGES[index];
  const rng = mulberry32(1000 + index * 77);
  state.setup = challenge.setup(engine, W, H, rng);
  if (state.setup.basket) state.basket = state.setup.basket;
  if (challenge.id === 'bridge') state.flag = { x: state.setup.targetX, y: state.setup.groundY };
  document.querySelectorAll('[data-challenge]').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.challenge) === index);
  });
  $('challenge-brief').textContent = challenge.brief;
  if (!silent) setBanner(challenge.brief);
  updateHud(0);
}

function spawnConfetti() {
  const colors = ['#e84a5f', '#f2a541', '#3fa7d6', '#7bc950', '#9b5de5', '#ffd94d'];
  for (let i = 0; i < 90; i += 1) {
    state.confetti.push({
      x: W / 2 + (Math.random() - 0.5) * 500,
      y: 60 + Math.random() * 80,
      vx: (Math.random() - 0.5) * 260,
      vy: 40 + Math.random() * 140,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
      color: colors[i % colors.length],
      life: 3 + Math.random() * 2,
    });
  }
}

function finishChallenge() {
  if (state.done) return;
  state.done = true;
  const seconds = (Date.now() - state.startTime) / 1000;
  state.stars = starsFor(state.playerParts, seconds);
  state.score += 500 + state.stars * 200;
  spawnConfetti();
  audio.fanfare();
  const challenge = CHALLENGES[state.challengeIndex];
  setBanner(`${challenge.doneText} ${state.stars} star${state.stars === 1 ? '' : 's'}! +${500 + state.stars * 200} points.`);
  updateHud(1);
}

function driveCarts() {
  for (const body of engine.bodies) {
    if (body.kind !== 'cart' || !body.autoDrive) continue;
    for (const w of body.wheels) {
      const vx = w.x - w.px;
      if (vx < 6.5) w.px -= 0.4;
      w.spin = vx * 0.06;
    }
  }
}

function applyDriveToWheels() {
  for (const body of engine.bodies) {
    if (body.kind !== 'cart') continue;
    for (const w of body.wheels) {
      const vx = w.x - w.px;
      w.spin = vx * 0.05;
    }
  }
}

engine.onImpact = (p, strength, x, y) => {
  const now = performance.now();
  if (strength > 9 && now - state.lastThud > 120) {
    state.lastThud = now;
    audio.thud(strength);
    engine.effects.push({ kind: 'dust', x, y: y - 4, r: 5, max: 20, life: 1 });
  }
};

engine.onBreak = () => {
  audio.crack();
};

const input = createInput(canvas, engine, {
  onSpawn: (body) => {
    state.playerParts += 1;
    audio.pop();
  },
  onBlast: () => audio.boom(),
  onPin: () => audio.click(),
  onErase: () => audio.click(),
  onTool: () => audio.click(),
  onPause: () => togglePause(),
  onReset: () => loadChallenge(state.challengeIndex),
  onClear: () => {
    engine.reset(W, H);
    state.setup = CHALLENGES[state.challengeIndex].setup(engine, W, H, mulberry32(1000 + state.challengeIndex * 77));
    state.playerParts = 0;
    state.done = false;
    setBanner('Cleared. Build something new.');
    updateHud(0);
  },
});

function togglePause() {
  state.paused = !state.paused;
  $('pause-btn').textContent = state.paused ? 'Resume' : 'Pause';
  setBanner(state.paused ? 'Paused. Press Space or Resume to keep playing.' : 'Playing.');
}

document.querySelectorAll('[data-challenge]').forEach((el) => {
  el.addEventListener('click', () => {
    audio.click();
    loadChallenge(Number(el.dataset.challenge));
  });
});
$('pause-btn').addEventListener('click', togglePause);
$('reset-btn').addEventListener('click', () => loadChallenge(state.challengeIndex));
$('sound-btn').addEventListener('click', () => {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  $('sound-btn').textContent = state.muted ? 'Sound: off' : 'Sound: on';
});
$('help-btn').addEventListener('click', () => {
  const panel = $('help-panel');
  panel.classList.toggle('hidden');
  audio.click();
});
$('clear-btn').addEventListener('click', () => {
  engine.reset(W, H);
  state.setup = CHALLENGES[state.challengeIndex].setup(engine, W, H, mulberry32(1000 + state.challengeIndex * 77));
  state.playerParts = 0;
  state.done = false;
  setBanner('Cleared. Build something new.');
  updateHud(0);
});

function drawPreview() {
  const preview = input.state.preview;
  if (!preview) return;
  const len = Math.hypot(preview.x2 - preview.x1, preview.y2 - preview.y1);
  if (len < 24) return;
  ctx2d.strokeStyle = input.state.tool === 'beam' ? 'rgba(91,127,166,0.9)' : 'rgba(201,143,74,0.9)';
  ctx2d.lineWidth = input.state.tool === 'beam' ? 14 : 10;
  ctx2d.lineCap = 'round';
  ctx2d.beginPath();
  ctx2d.moveTo(preview.x1, preview.y1);
  ctx2d.lineTo(preview.x2, preview.y2);
  ctx2d.stroke();
  ctx2d.fillStyle = '#2e2a26';
  ctx2d.font = 'bold 13px system-ui, sans-serif';
  ctx2d.textAlign = 'left';
  ctx2d.fillText(`${Math.round(len)} px`, preview.x2 + 10, preview.y2 - 10);
}

function drawConfetti() {
  for (const c of state.confetti) {
    ctx2d.save();
    ctx2d.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx2d.translate(c.x, c.y);
    ctx2d.rotate(c.rot);
    ctx2d.fillStyle = c.color;
    ctx2d.fillRect(-5, -3, 10, 6);
    ctx2d.restore();
  }
}

function drawFrame() {
  render(ctx2d, engine, W, H, { basket: state.basket, flag: state.flag });
  drawPreview();
  drawConfetti();
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    acc += dt;
    while (acc >= STEP) {
      driveCarts();
      engine.step(STEP);
      acc -= STEP;
    }
    applyDriveToWheels();
    for (const c of state.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 160 * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < H + 20);
    const challenge = CHALLENGES[state.challengeIndex];
    if (state.setup && !state.done) {
      const result = challenge.progress(engine, state.setup);
      state.score = Math.round(result.value * 500);
      if (result.done) finishChallenge();
      else updateHud(result.value);
    }
  }
  drawFrame();
  requestAnimationFrame(loop);
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (!shotName) loadChallenge(state.challengeIndex, true);
});

if (shotName) {
  resize();
  const hudCtx = {
    engine, W, H,
    hud: ({ challenge, score, progress, message }) => {
      $('challenge-name').textContent = challenge;
      $('score').textContent = String(score);
      $('stars').textContent = '★★★';
      $('parts').textContent = String(engine.bodies.length);
      $('progress-fill').style.width = `${Math.round(progress * 100)}%`;
      $('progress-label').textContent = `${Math.round(progress * 100)}%`;
      setBanner(message);
    },
  };
  const extra = stageShot(shotName, hudCtx);
  if (extra.flag) state.flag = extra.flag;
  if (extra.basket) state.basket = extra.basket;
  state.paused = true;
  input.setTool('plank');
  drawFrame();
  window.__tumbleworks = { ready: true, shot: shotName, engine, state };
  requestAnimationFrame(() => drawFrame());
} else {
  loadChallenge(0);
  input.setTool('grab');
  window.__tumbleworks = { ready: true, shot: null, engine, state, loadChallenge };
  requestAnimationFrame(loop);
}
