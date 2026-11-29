// Mouse, keyboard and the toolbar: pick a tool, then click or drag on the
// canvas to build. Planks and beams are drawn by dragging from one end to
// the other, so a player can place them precisely.
import { spawnBall, spawnBeam, spawnCart, spawnCrate, spawnPlank, spawnWheel, PALETTE } from './shapes.js';

export const TOOLS = [
  { id: 'grab', name: 'Grab', key: '1', hint: 'Drag parts around' },
  { id: 'crate', name: 'Crate', key: '2', hint: 'Click to drop a crate' },
  { id: 'ball', name: 'Ball', key: '3', hint: 'Click to drop a ball' },
  { id: 'plank', name: 'Plank', key: '4', hint: 'Drag to lay a plank' },
  { id: 'beam', name: 'Beam', key: '5', hint: 'Drag to lay a steel beam' },
  { id: 'wheel', name: 'Wheel', key: '6', hint: 'Click to drop a wheel' },
  { id: 'cart', name: 'Cart', key: '7', hint: 'Click to spawn a cart' },
  { id: 'bomb', name: 'Blast', key: '8', hint: 'Click to blast parts apart' },
  { id: 'pin', name: 'Pin', key: '9', hint: 'Click a part to pin or free it' },
  { id: 'erase', name: 'Erase', key: '0', hint: 'Click a part to remove it' },
];

const BALL_COLORS = PALETTE.ball;

export function createInput(canvas, engine, hooks) {
  const state = {
    tool: 'grab',
    mouseX: 0,
    mouseY: 0,
    down: false,
    anchor: null,
    preview: null,
    colorIndex: 0,
  };

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function spawnAt(tool, x, y) {
    let body = null;
    if (tool === 'crate') body = spawnCrate(engine, x, y, 46);
    else if (tool === 'ball') {
      body = spawnBall(engine, x, y, 16 + ((state.colorIndex * 7) % 12), BALL_COLORS[state.colorIndex % BALL_COLORS.length]);
      state.colorIndex += 1;
    } else if (tool === 'wheel') body = spawnWheel(engine, x, y, 18);
    else if (tool === 'cart') body = spawnCart(engine, x, y, 1);
    if (body && hooks.onSpawn) hooks.onSpawn(body);
    return body;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const pos = canvasPos(event);
    state.mouseX = pos.x;
    state.mouseY = pos.y;
    state.down = true;
    canvas.setPointerCapture(event.pointerId);
    if (state.tool === 'grab') {
      const p = engine.nearestParticle(pos.x, pos.y, 60);
      if (p) {
        engine.grabbed = p;
        engine.grabX = pos.x;
        engine.grabY = pos.y;
        if (hooks.onGrab) hooks.onGrab(p);
      }
    } else if (state.tool === 'plank' || state.tool === 'beam') {
      state.anchor = pos;
      state.preview = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
    } else if (state.tool === 'bomb') {
      const hit = engine.explode(pos.x, pos.y, 170, 34);
      if (hooks.onBlast) hooks.onBlast(pos.x, pos.y, hit);
    } else if (state.tool === 'pin') {
      const p = engine.nearestParticle(pos.x, pos.y, 50);
      if (p) {
        p.pinned = !p.pinned;
        if (hooks.onPin) hooks.onPin(p);
      }
    } else if (state.tool === 'erase') {
      const body = engine.bodyNear(pos.x, pos.y, 46);
      if (body) {
        engine.removeBody(body);
        if (hooks.onErase) hooks.onErase(body);
      }
    } else {
      spawnAt(state.tool, pos.x, pos.y);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = canvasPos(event);
    state.mouseX = pos.x;
    state.mouseY = pos.y;
    if (engine.grabbed) {
      engine.grabX = pos.x;
      engine.grabY = pos.y;
    }
    if (state.anchor && state.preview) {
      state.preview.x2 = pos.x;
      state.preview.y2 = pos.y;
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const pos = canvasPos(event);
    state.down = false;
    if (engine.grabbed) {
      engine.grabbed = null;
      if (hooks.onRelease) hooks.onRelease();
    }
    if (state.anchor && state.preview) {
      const len = Math.hypot(pos.x - state.anchor.x, pos.y - state.anchor.y);
      if (len >= 24) {
        let body = null;
        if (state.tool === 'plank') body = spawnPlank(engine, state.anchor.x, state.anchor.y, pos.x, pos.y);
        else if (state.tool === 'beam') body = spawnBeam(engine, state.anchor.x, state.anchor.y, pos.x, pos.y);
        if (body && hooks.onSpawn) hooks.onSpawn(body);
      }
      state.anchor = null;
      state.preview = null;
    }
  });

  canvas.addEventListener('pointercancel', () => {
    state.down = false;
    state.anchor = null;
    state.preview = null;
    engine.grabbed = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      setTool(tool.id);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      if (hooks.onPause) hooks.onPause();
    } else if (event.key === 'r' || event.key === 'R') {
      if (hooks.onReset) hooks.onReset();
    } else if (event.key === 'c' || event.key === 'C') {
      if (hooks.onClear) hooks.onClear();
    }
  });

  function setTool(id) {
    const tool = TOOLS.find((t) => t.id === id);
    if (!tool) return;
    state.tool = id;
    state.anchor = null;
    state.preview = null;
    if (engine.grabbed) engine.grabbed = null;
    document.querySelectorAll('[data-tool]').forEach((el) => {
      el.classList.toggle('active', el.dataset.tool === id);
    });
    const hint = document.getElementById('tool-hint');
    if (hint) hint.textContent = `${tool.name}: ${tool.hint}`;
    if (hooks.onTool) hooks.onTool(tool);
  }

  return { state, setTool, TOOLS };
}
