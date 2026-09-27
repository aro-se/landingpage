// Orb building block: the only thing the rest of the page knows is setState(chapter).
// Swapping the page's main motif later means replacing just this file.
import { makeLogo } from './logo.js';
import { drawGlobe } from './globe.js';
import { drawFlow } from './flow.js';
import { drawStack } from './stack.js';

const STATES = {
  hero:       { form: 'logo-orbit',   scale: 1,   opacity: 0.9,  mark: false },
  leadership: { form: 'globe',        scale: 1,   opacity: 0.9,  mark: false },
  operations: { form: 'flow',         scale: 1,   opacity: 0.9,  mark: false },
  technology: { form: 'stack',        scale: 1,   opacity: 0.9,  mark: false },
  career:     { form: 'stack',        scale: 0.4, opacity: 0.3,  mark: false },
  contact:    { form: 'logo-signal',  scale: 1,   opacity: 0.9,  mark: false },
};

// renderers take (ctx, size, t, age): t is the shared slow clock, age the real
// seconds since this form was shown (used by the logo to assemble itself)
const FORMS = {
  'logo-orbit': () => makeLogo('orbit'),
  'logo-signal': () => makeLogo('signal'),
  globe: () => drawGlobe,
  flow: () => drawFlow,
  stack: () => drawStack,
};

const SPEED = 0.35;       // slowed down from the loader tempo
const STILL_T = 3;        // frame shown for reduced motion
const FADE_MS = 800;      // matches .orb-canvas transition

export function createOrb(stage) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const inner = stage.querySelector('.orb-inner');
  const mark = stage.querySelector('.orb-mark');

  const layers = [0, 1].map(() => {
    const canvas = document.createElement('canvas');
    canvas.className = 'orb-canvas';
    inner.insertBefore(canvas, mark);
    return { canvas, ctx: canvas.getContext('2d'), render: null, born: 0 };
  });

  let front = 0;
  let current = null;
  let size = 1;
  let clock = STILL_T;
  let last = 0;
  let running = false;

  function draw(layer) {
    layer.ctx.clearRect(0, 0, size, size);
    // reduced motion: show every form fully assembled
    const age = reduce.matches ? 1e6 : (performance.now() - layer.born) / 1000;
    if (layer.render) layer.render(layer.ctx, size, clock, age);
  }

  function drawAll() { layers.forEach(draw); }

  function resize() {
    const rect = inner.getBoundingClientRect();
    // measure unscaled size so the career shrink does not lower resolution
    const scale = parseFloat(getComputedStyle(inner).getPropertyValue('--orb-scale')) || 1;
    size = Math.max(1, Math.round(rect.width / scale));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    layers.forEach((l) => {
      l.canvas.width = size * dpr;
      l.canvas.height = size * dpr;
      l.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    drawAll();
  }

  function frame(now) {
    if (!running) return;
    clock += Math.min(0.1, (now - last) / 1000) * SPEED;
    last = now;
    drawAll();
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduce.matches || document.hidden) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function setState(name) {
    const s = STATES[name];
    if (!s || name === current) return;
    const prev = current && STATES[current];
    current = name;

    inner.style.setProperty('--orb-scale', s.scale);
    inner.style.setProperty('--orb-opacity', s.opacity);
    mark.classList.toggle('is-visible', s.mark);

    if (prev && prev.form === s.form) return;

    // cross-fade: the new form draws on the back layer, which then becomes front
    const back = 1 - front;
    const old = layers[front];
    layers[back].render = FORMS[s.form]();
    layers[back].born = performance.now();
    layers[back].canvas.classList.add('is-front');
    old.canvas.classList.remove('is-front');
    front = back;
    drawAll();
    // stop drawing the faded-out form once it is invisible
    setTimeout(() => { if (layers[front] !== old) { old.render = null; draw(old); } }, FADE_MS + 50);
  }

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) running = false;
    else start();
  });

  resize();
  start();
  return { setState };
}
