// Orb around the monogram: "working" state from thinking-orbs (MIT, Jakub Antalik)
// https://github.com/Jakubantalik/thinking-orbs
import { resolvePreset, MODE_FRAMES, paintFrame } from 'https://cdn.jsdelivr.net/npm/thinking-orbs@0.3.1/dist/engine.es.js';

var canvas = document.getElementById('node-network');
if (canvas) {
  var ctx = canvas.getContext('2d');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var SPEED = 0.35;     // slowed down from the loader tempo
  var SCALE = 0.96;     // orb diameter relative to the orbit box
  var STILL_T = 3;      // frame shown for reduced motion
  // the 64px preset is the richer design; the engine scales it to our pixel size
  var preset = resolvePreset('working', 64);

  var size = 0;
  var clock = STILL_T;  // own clock so pauses resume without a jump
  var last = 0;
  var running = false;

  var resize = function () {
    var box = canvas.parentElement;
    size = Math.max(1, Math.round(Math.min(box.clientWidth, box.clientHeight) * SCALE));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  var draw = function () {
    ctx.clearRect(0, 0, size, size);
    paintFrame(ctx, MODE_FRAMES[preset.mode](size, clock * preset.speed, preset.opts), true);
  };

  var frame = function (now) {
    if (!running) return;
    clock += Math.min(0.1, (now - last) / 1000) * SPEED;
    last = now;
    draw();
    requestAnimationFrame(frame);
  };

  var start = function () {
    if (running || reduceMotion.matches || document.hidden) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };

  window.addEventListener('resize', function () {
    resize();
    if (!running) draw();
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) running = false;
    else start();
  });

  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', function () {
      if (reduceMotion.matches) { running = false; draw(); }
      else start();
    });
  }

  resize();
  draw();
  start();
}
