// The dot cloud. One canvas lies behind the text and moves along with the window. Every
// .slot in the page is a place where the cloud takes a shape, and scrolling from one slot
// to the next turns one shape into the other: the same dots, only in new places.
import { buildForm, COUNT, FORMS, random } from './forms.js';

const RAD = Math.PI / 180;
const OVERSIZE = 1.25; // how much taller than the window the canvas is, see #cloud in style.css
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

/* ---------- drawing ---------- */

// Each dot knows its place in the shape before and the shape after. The vertex shader
// works out where it is in both and moves it across, a little earlier or later than its
// neighbours and on a slight detour, so the cloud streams instead of sliding.
const VERTEX = `
attribute vec3 placeA, lookA, placeB, lookB; // look: copper, alpha, flow (see forms.js)
attribute vec4 seed;                         // delay, direction, reach, warmth
uniform vec2 screen;
uniform float time, progress, gather, density, unit;
uniform vec4 boxA, boxB;                     // centre and half size, in CSS pixels
uniform mat3 turnA, turnB;
uniform vec3 kindA, kindB;                   // 1 for lanes, 1 for a solid globe, dot size
uniform vec3 ink, copper;
varying vec4 colour;

void put(vec3 place, vec3 look, vec4 box, mat3 turn, vec3 kind,
         out vec2 at, out float warm, out float alpha, out float size) {
  warm = look.x;
  alpha = look.y;
  size = kind.z;
  if (kind.x > .5) {
    // lanes: drift in from the left, find the right lane, turn copper when resolved
    float way = fract(place.x + time * .022);
    float sorted = smoothstep(.10, .46, way + .09 * (seed.z - .5));
    float loose = place.y + .05 * sin(time * .6 + place.x * 60. + seed.w * 6.);
    at = box.xy + vec2(way * 2. - 1., mix(loose, place.z, sorted)) * box.zw;
    alpha *= smoothstep(0., .07, way) * mix(.55, 1., sorted);
    warm = smoothstep(.5, .86, way);
    size *= mix(1.15, .92, sorted);
  } else {
    vec3 p = turn * place;
    at = box.xy + p.xy * (1. + .10 * p.z) * box.zw;
    float front = smoothstep(-.12, .8, p.z);
    alpha *= mix(1., .05 + .95 * front, kind.y);
    size *= mix(1., .72 + .5 * front, kind.y);
  }
  if (look.z >= 0.) {
    // a signal passes: light up at once, fade slowly
    float since = fract(time * .17 - fract(look.z) + floor(look.z) * .37);
    float glow = exp(-since * 11.);
    float seen = kind.y > .5 ? smoothstep(-.2, .2, (turn * place).z) : 1.;
    alpha = max(alpha, glow * seen);
    size *= 1. + glow * 1.1;
    warm = max(warm, glow);
  }
}

void main() {
  vec2 a, b;
  float warmA, warmB, alphaA, alphaB, sizeA, sizeB;
  put(placeA, lookA, boxA, turnA, kindA, a, warmA, alphaA, sizeA);
  put(placeB, lookB, boxB, turnB, kindB, b, warmB, alphaB, sizeB);

  float t = clamp((progress - seed.x * .42) / .58, 0., 1.);
  t = t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
  float midway = sin(3.14159 * t);
  vec2 away = vec2(cos(seed.y), sin(seed.y));
  vec2 at = mix(a, b, t) + away * midway * (34. + 90. * seed.z) * unit;
  at += vec2(sin(time * .9 + seed.y * 3.), cos(time * .8 + seed.y * 5.)) * .35 * unit;

  // once, when the page opens, the dots gather from around their places
  float here = clamp((gather - seed.x * .45) / .55, 0., 1.);
  here = 1. - pow(1. - here, 3.);
  at += away * (1. - here) * (50. + 150. * seed.z) * unit;

  float alpha = mix(alphaA, alphaB, t) * mix(1., .8, midway) * here;
  float warm = clamp(mix(warmA, warmB, t) + midway * .35 * seed.w, 0., 1.);
  gl_Position = vec4(at.x / screen.x * 2. - 1., 1. - at.y / screen.y * 2., 0., 1.);
  gl_PointSize = max(1.5, mix(sizeA, sizeB, t) * density);
  colour = vec4(mix(ink, copper, warm), alpha);
}`;

const FRAGMENT = `
precision mediump float;
varying vec4 colour;
void main() {
  float alpha = smoothstep(.5, .3, length(gl_PointCoord - .5)) * colour.a;
  gl_FragColor = vec4(colour.rgb * alpha, alpha);
}`;

const INK = [0.945, 0.93, 0.905];
const COPPER = [0.93, 0.60, 0.40];
const UNIFORMS = ['screen', 'time', 'progress', 'gather', 'density', 'unit',
  'boxA', 'boxB', 'turnA', 'turnB', 'kindA', 'kindB', 'ink', 'copper'];

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/* ---------- which dot becomes which ---------- */

// Both shapes are ranked along a direction, and equal ranks belong together. That keeps
// neighbours together on the way. One pair of rankings for each change of shape.
const around = (d, rnd) => Math.atan2(d[1], d[0]) + rnd.bell() * 0.25;
const down = (d, rnd) => d[1] + rnd.bell() * 0.12;
const RANKS = [
  [around, around],                                     // monogram, globe
  [down, (d) => d[2] * 0.8 + d[1] * 0.2],               // globe, lanes
  [(d, rnd) => d[2] + rnd.bell() * 0.05, down],         // lanes, stack
  [down, (d) => d[1]],                                  // stack, line
  [(d, rnd) => d[1] + rnd.bell() * 0.05, down],         // line, monogram
];

function ranked(dots, rank, seed) {
  const rnd = random(seed);
  const keys = dots.map((d) => rank(d, rnd));
  const order = [...keys.keys()].sort((a, b) => keys[a] - keys[b]);
  const packed = new Float32Array(COUNT * 6);
  order.forEach((from, to) => packed.set(dots[from], to * 6));
  return packed;
}

function seeds() {
  const rnd = random(29);
  const packed = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    const f = i / COUNT;
    packed.set([
      0.55 * rnd() + 0.45 * (0.5 + 0.5 * Math.sin(f * 9)),    // neighbours set off together
      Math.sin(f * 14) * 2.4 + f * 5 + rnd.bell() * 0.7,      // and take a similar detour
      rnd(), rnd(),
    ], i * 4);
  }
  return packed;
}

/* ---------- the page ---------- */

// where the rows of the career sit, so the line can put a dot next to each
function measure(slot, unit) {
  const box = slot.getBoundingClientRect();
  const nodes = [...slot.parentNode.querySelectorAll('[data-node]')].map((row) => {
    const r = row.getBoundingClientRect();
    return { y: r.top - box.top + Math.min(r.height / 2, 16 * unit), big: row.dataset.node === '2' };
  });
  return { width: box.width, height: box.height, unit, nodes };
}

// turns a shape around the upright axis, then tips it towards the reader
function turn(yaw, tilt) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(tilt), s = Math.sin(tilt);
  return [a, s * b, c * b, 0, c, -s, -b, s * a, c * a];
}
const FLAT = [1, 0, 0, 0, 1, 0, 0, 0, 1];

// how a shape is held at a given moment: turned how far, solid or not, how large its dots
function pose(form, time, pointer) {
  switch (form) {
    case 'mark':
    case 'signal':
      return { turn: turn(-pointer.x * 0.34 + Math.sin(time * 0.4) * 0.07, pointer.y * 0.26 + Math.cos(time * 0.33) * 0.05), size: 0.0068 };
    case 'globe':
      return { turn: turn((-14 + 36 * Math.sin(time * 0.16) + pointer.x * 8) * RAD, 25 * RAD), size: 0.0062, solid: 1 };
    case 'stack':
      return { turn: turn(0.66 + 0.2 * Math.sin(time * 0.22) + pointer.x * 0.2, 25 * RAD), size: 0.0072 };
    default: // lanes and line fill their slot and stay flat
      return { turn: FLAT, size: 0 };
  }
}

// Starts the cloud on the given canvas. Returns false if the browser has no WebGL.
export function startCloud(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return false;

  const slots = FORMS.map((form) => document.querySelector(`[data-form="${form}"]`));
  const logo = document.getElementById('logo').getAttribute('d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };

  let W = 0, H = 0, tall = 0;  // the window, and the height of the canvas
  let density = 1, unit = 1;   // device pixels and design pixels per CSS pixel
  let at, uniform, seedBuffer;
  let changes = [];            // two buffers for each change of shape
  let lost = false;

  const dots = {};
  const shape = (i) => dots[FORMS[i]] ??= buildForm(FORMS[i], {
    logo,
    track: FORMS[i] === 'line' ? measure(slots[i], unit) : null,
  });
  function change(i) {
    if (!changes[i]) {
      changes[i] = [0, 1].map((side) => {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, ranked(shape(i + side), RANKS[i][side], 31 + i * 2 + side), gl.STATIC_DRAW);
        return buffer;
      });
    }
    return changes[i];
  }

  function setUp() {
    const program = createProgram(gl);
    if (!program) return false;
    gl.useProgram(program);
    at = Object.fromEntries(['placeA', 'lookA', 'placeB', 'lookB', 'seed'].map((n) => [n, gl.getAttribLocation(program, n)]));
    Object.values(at).forEach((location) => gl.enableVertexAttribArray(location));
    uniform = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)]));
    gl.uniform3fv(uniform.ink, INK);
    gl.uniform3fv(uniform.copper, COPPER);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    seedBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, seeds(), gl.STATIC_DRAW);
    changes = [];
    return true;
  }

  function resize() {
    W = canvas.clientWidth;
    tall = canvas.clientHeight;
    H = tall / OVERSIZE;
    density = Math.min(devicePixelRatio || 1, 2);
    unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    canvas.width = Math.round(W * density);
    canvas.height = Math.round(tall * density);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /* ---------- every frame ---------- */

  let place = -1;       // where the cloud is between the shapes: 1.5 is halfway from the second to the third
  let gather = 0;       // how far the dots have come together since the page opened
  let before = 0;       // time of the last frame
  let drawn = '';       // what the last picture showed, to skip pictures that would look the same

  // a shape begins to form just below the screen and is complete well before its slot is centred
  function goal(boxes) {
    let to = 0;
    for (let i = 1; i < boxes.length; i++) {
      const anchor = boxes[i].top + Math.min(boxes[i].height / 2, H * 0.3);
      const share = clamp((H * 1.3 - anchor) / (H * 0.68));
      if (share > 0) to = i - 1 + share;
    }
    return reduced.matches ? Math.round(to) : to;
  }

  function draw(now, step) {
    if (lost || !W || !H) return;
    const boxes = slots.map((slot) => slot.getBoundingClientRect());
    const to = goal(boxes);
    if (place < 0 || reduced.matches) place = to;
    // after a jump, only the last change is worth watching
    else if (Math.abs(to - place) > 1) place = to - Math.sign(to - place);
    place += (to - place) * (1 - Math.exp(-8.4 * step));
    if (Math.abs(to - place) < 0.0004) place = to;
    gather = reduced.matches ? 1 : Math.min(1, gather + step / 1.5);
    const ease = 1 - Math.exp(-3 * step);
    pointer.x += (pointer.toX - pointer.x) * ease;
    pointer.y += (pointer.toY - pointer.y) * ease;

    const i = Math.min(RANKS.length - 1, Math.floor(place));
    const progress = place - i;
    const active = [progress < 1 && boxes[i], progress > 0 && boxes[i + 1]].filter(Boolean);
    const inSight = Math.min(...active.map((b) => b.top)) < H * 1.1 && Math.max(...active.map((b) => b.bottom)) > -H * 0.1;
    const picture = !inSight ? 'empty' : reduced.matches ? [place, scrollY].join() : '';
    if (picture && picture === drawn) return;
    drawn = picture;

    // The canvas is part of the page and is only put back into place for every picture.
    // Between two pictures it scrolls like the text, so the dots stay next to their words.
    const wish = clamp(scrollY - (tall - H) / 2, 0, Math.max(0, document.body.offsetHeight - tall));
    const top = Math.round(wish * density) / density; // on whole pixels, or the dots turn soft
    const shift = scrollY - top;
    canvas.style.transform = `translateY(${top}px)`;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!inSight) return;

    const [bufferA, bufferB] = change(i);
    for (const [buffer, side] of [[bufferA, 'A'], [bufferB, 'B']]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.vertexAttribPointer(at[`place${side}`], 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(at[`look${side}`], 3, gl.FLOAT, false, 24, 12);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
    gl.vertexAttribPointer(at.seed, 4, gl.FLOAT, false, 0, 0);

    const time = reduced.matches ? 6 : now / 1000;
    gl.uniform2f(uniform.screen, W, tall);
    gl.uniform1f(uniform.time, time);
    gl.uniform1f(uniform.progress, progress);
    gl.uniform1f(uniform.gather, gather);
    gl.uniform1f(uniform.density, density);
    gl.uniform1f(uniform.unit, unit);
    for (const [index, side] of [[i, 'A'], [i + 1, 'B']]) {
      const form = FORMS[index], box = boxes[index];
      const wide = form === 'lanes' || form === 'line';
      const half = wide ? [box.width / 2, box.height / 2] : Array(2).fill(Math.min(box.width, box.height) / 2);
      const { turn: matrix, size, solid = 0 } = pose(form, time, pointer);
      const dot = size ? clamp(half[0] * size, 1.25, 3 * unit)
        : form === 'lanes' ? clamp(W / 620, 1.35, 2.3 * unit)
        : 1.7 * unit;
      gl.uniform4f(uniform[`box${side}`], box.left + box.width / 2, box.top + box.height / 2 + shift, ...half);
      gl.uniformMatrix3fv(uniform[`turn${side}`], false, matrix);
      gl.uniform3f(uniform[`kind${side}`], form === 'lanes' ? 1 : 0, solid, dot);
    }
    gl.drawArrays(gl.POINTS, 0, COUNT);
  }

  function frame(now) {
    if (devicePixelRatio && Math.min(devicePixelRatio, 2) !== density) resize(); // moved to another screen
    draw(now, Math.min(1, (now - before) / 1000));
    before = now;
    // one missing change per picture, so that scrolling never has to wait for one
    const missing = RANKS.findIndex((_, i) => !changes[i]);
    if (missing >= 0 && !lost) change(missing);
    requestAnimationFrame(frame);
  }

  /* ---------- start ---------- */

  if (!setUp()) return false;
  resize();

  // drawing right away, in the same frame, keeps the picture from blinking
  new ResizeObserver(() => { resize(); drawn = ''; draw(performance.now(), 0); }).observe(canvas);

  // the rows of the career move when the font arrives or the window changes
  const line = FORMS.indexOf('line');
  const rows = new ResizeObserver(() => {
    delete dots.line;
    for (const i of [line - 1, line]) {
      changes[i]?.forEach((buffer) => gl.deleteBuffer(buffer));
      changes[i] = null;
    }
    drawn = '';
  });
  slots[line].parentNode.querySelectorAll('li').forEach((row) => rows.observe(row));

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced.matches) return;
    pointer.toX = e.clientX / W * 2 - 1;
    pointer.toY = e.clientY / H * 2 - 1;
  }, { passive: true });

  // phones may take the graphics memory away from pages in the background
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = !setUp(); resize(); drawn = ''; });

  requestAnimationFrame((now) => { before = now; frame(now); });
  return true;
}
