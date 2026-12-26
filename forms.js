// The six shapes of the dot cloud. Every shape is a list of COUNT dots:
//
//   [x, y, z, copper, alpha, flow]
//
//   x, y, z   place inside the shape's box, from -1 to 1
//   copper    0 is the ink colour, 1 is copper
//   alpha     brightness at rest
//   flow      where the dot sits on a path that signals travel along, or -1 if it
//             never lights up. The whole part picks the path, the fraction is the
//             position on it.
//
// Everything here is plain arithmetic: no page, no canvas, the same dots every time.
import land from './land.js';

export const COUNT = 8400;
export const FORMS = ['mark', 'globe', 'lanes', 'stack', 'line', 'signal'];

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const smooth = (from, to, x) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// a small seeded generator, so a shape can be rebuilt without its dots jumping
export function random(seed) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.bell = () => (next() + next() + next() + next() - 2) / 2; // around 0, within -1 and 1
  return next;
}

// top up with loose dust, or cut, until there are exactly COUNT dots
function fill(dots, dust) {
  while (dots.length < COUNT) dots.push(dust());
  dots.length = COUNT;
  return dots;
}

/* ---------- monogram ---------- */

// The outline of the logo as short straight pieces [x1, y1, x2, y2], from 0 to 1. Read
// by hand, because asking the browser about thousands of points is slow on a phone.
// The path knows M, L, C, Z and half circles (A), on a square of 1090 that is upside down.
function outline(path) {
  const pieces = [];
  let at = [0, 0], start = at;
  const lineTo = (x, y) => {
    pieces.push([at[0] / 1090, 1 - at[1] / 1090, x / 1090, 1 - y / 1090]);
    at = [x, y];
  };
  for (const [, command, rest] of path.matchAll(/([MLCAZ])([^MLCAZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    const [x0, y0] = at;
    if (command === 'M') start = at = n;
    if (command === 'L') lineTo(...n);
    if (command === 'Z') lineTo(...start);
    if (command === 'C') {
      const curve = (a, b, c, d, t) => a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3;
      for (let t = 1 / 16; t <= 1; t += 1 / 16) lineTo(curve(x0, n[0], n[2], n[4], t), curve(y0, n[1], n[3], n[5], t));
    }
    if (command === 'A') {
      const x = (x0 + n[5]) / 2, y = (y0 + n[6]) / 2; // the centre of the circle
      for (let i = 1; i <= 48; i++) {
        const a = i / 48 * Math.PI, c = Math.cos(a), d = Math.sin(a);
        lineTo(x + (x0 - x) * c + (y0 - y) * d, y + (y0 - y) * c - (x0 - x) * d);
      }
    }
  }
  return pieces;
}

// lays a honeycomb over the logo, spaced so that about `count` dots land inside it
function monogram(count, size, logo, rnd) {
  const pieces = outline(logo);
  // the filled stretches of one row, as [from, to]: every second crossing leaves the shape
  const spans = (y) => pieces
    .filter(([, y1, , y2]) => (y1 > y) !== (y2 > y))
    .map(([x1, y1, x2, y2]) => x1 + (y - y1) / (y2 - y1) * (x2 - x1))
    .sort((a, b) => a - b)
    .flatMap((x, i, all) => (i % 2 ? [[all[i - 1], x]] : []));

  let area = 0;
  for (let i = 0; i < 200; i++) for (const [from, to] of spans((i + 0.5) / 200)) area += (to - from) / 200;

  const step = Math.sqrt(area / (count * 0.866));
  const dots = [];
  let row = 0;
  for (let y = step / 2; y < 1; y += step * 0.866, row++) {
    const first = step / 2 + (row % 2) * step / 2;
    for (const [from, to] of spans(y)) {
      for (let x = first + Math.ceil((from - first) / step) * step; x < to; x += step) {
        const u = (x * 2 - 1) / 0.9;
        const v = (y * 2 - 1) / 0.9;
        const light = u * 0.5 + v * 0.86; // copper comes in from the lower right
        dots.push([
          u * size, v * size, (rnd() - 0.5) * 0.12,
          smooth(0.05, 0.8, light),
          clamp(0.74 - 0.34 * light + 0.62 * smooth(0.1, 0.9, light) + 0.1 * rnd.bell(), 0.3, 1),
          -1,
        ]);
      }
    }
  }
  return dots;
}

function mark({ logo }) {
  const rnd = random(7);
  return fill(monogram(COUNT * 0.93, 0.93, logo, rnd), () => {
    const a = rnd() * TAU, r = 0.98 + Math.abs(rnd.bell()) * 0.5;
    return [Math.cos(a) * r, Math.sin(a) * r, rnd.bell() * 0.3, rnd() < 0.25 ? 1 : 0, 0.1 + rnd() * 0.35, -1];
  });
}

// the monogram again, smaller, sending out rings
function signal({ logo }) {
  const rnd = random(11);
  const dots = monogram(COUNT * 0.6, 0.4, logo, rnd);
  [0.52, 0.64, 0.78, 0.94].forEach((r, ring) => {
    const n = Math.round(300 + r * 260);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      dots.push([Math.cos(a) * r, Math.sin(a) * r, 0, 1, 0.3 - 0.055 * ring, ring * 0.17 + 0.05]);
    }
  });
  return fill(dots, () => {
    const a = rnd() * TAU, r = 0.46 + rnd() * 0.56;
    return [Math.cos(a) * r, Math.sin(a) * r, 0, 0.4, 0.1, -1];
  });
}

/* ---------- globe: from Berlin to where the team and DoorDash sit ---------- */

const BERLIN = [52.5, 13.4];
const SITES = [
  [37.8, -122.4], [40.7, -74.0], [33.4, -111.9], // San Francisco, New York, Tempe
  [51.5, -0.1], [55.7, 12.6], [60.2, 24.9],      // London, Copenhagen, Helsinki
  [47.5, 19.0], [45.8, 21.2],                    // Budapest, Timisoara
  [41.7, 44.8], [32.1, 34.8], [35.7, 139.7],     // Tbilisi, Tel Aviv, Tokyo
];

function onGlobe(lat, lon, radius = 1) {
  const a = lat * RAD, b = lon * RAD;
  return [Math.cos(a) * Math.sin(b) * radius, -Math.sin(a) * radius, Math.cos(a) * Math.cos(b) * radius];
}

function globe() {
  const rnd = random(13);
  const dots = [];

  // places first: if there were ever too many dots, the oceans would thin out, not the map
  [BERLIN, ...SITES].forEach(([lat, lon], i) => {
    const n = i ? 26 : 60;
    const radius = (i ? 0.011 : 0.02) / RAD;
    for (let k = 0; k < n; k++) {
      const r = radius * Math.sqrt(rnd()), a = rnd() * TAU;
      dots.push([...onGlobe(lat + Math.sin(a) * r, lon + Math.cos(a) * r / Math.cos(lat * RAD), 0.955), 1, 1, -1]);
    }
  });

  // great circles, lifted off the surface: the longer the way, the higher the arc
  const from = onGlobe(...BERLIN);
  SITES.forEach((site, i) => {
    const to = onGlobe(...site);
    const angle = Math.acos(clamp(from[0] * to[0] + from[1] * to[1] + from[2] * to[2], -1, 1));
    const n = Math.round(60 + angle * 170);
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      const p = Math.sin((1 - f) * angle) / Math.sin(angle);
      const q = Math.sin(f * angle) / Math.sin(angle);
      const h = 0.95 * (1 + 0.2 * Math.sin(Math.PI * f) * angle / Math.PI);
      dots.push([
        (from[0] * p + to[0] * q) * h, (from[1] * p + to[1] * q) * h, (from[2] * p + to[2] * q) * h,
        1, 0.62, f * 0.98 + (i * 7) % 10,
      ]);
    }
  });

  for (let i = 0; i < land.length; i += 2) {
    dots.push([...onGlobe(land[i] / 10, land[i + 1] / 10, 0.95), 0, 0.9, -1]);
  }

  return fill(dots, () => {
    const y = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - y * y) * 0.95;
    return [r * Math.cos(a), y * 0.95, r * Math.sin(a), 0, 0.13, -1];
  });
}

/* ---------- lanes: requests drift in and are sorted ---------- */

// here x runs from 0 to 1 along the way, y is the place while unsorted, z the lane
function lanes() {
  const rnd = random(17);
  const rows = 9, perRow = Math.floor(COUNT / (3 * rows));
  const dots = [];
  for (let lane = 0; lane < 3; lane++) {
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < perRow; i++) {
        dots.push([
          (i + (row % 2) * 0.5) / perRow,
          clamp(rnd.bell() * 1.25, -1, 1),
          (lane - 1) * 0.6 + (row - 4) * 0.036,
          0, 0.6 + rnd() * 0.4, -1,
        ]);
      }
    }
  }
  return fill(dots, () => [rnd(), rnd.bell(), Math.floor(rnd() * 3) * 0.6 - 0.6, 0, 0.4, -1]);
}

/* ---------- stack: electronics, servers, automation, local AI ---------- */

function stack() {
  const rnd = random(19);
  const WIDTH = 0.6, GAP = 0.5;
  const dots = [];

  // one dot on a layer: u and v run from -1 to 1 across it, lift raises it off the plane
  const put = (layer, u, v, { copper = 0, alpha = 0.5, flow = -1, lift = 0 } = {}) =>
    dots.push([u * WIDTH, (1.5 - layer) * GAP - lift, v * WIDTH, copper, alpha, flow]);

  // dots along a line; with `path`, signals travel from its start to its end
  const draw = (layer, points, step, { path = null, ...look } = {}) => {
    const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    const n = Math.max(2, Math.round(total / step));
    for (let j = 0; j <= n; j++) {
      let d = j / n * total, i = 0;
      while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
      const q = clamp(d / lengths[i]);
      const [a, b] = [points[i], points[i + 1]];
      put(layer, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q,
        { ...look, flow: path ? path[0] + (path[1] - path[0]) * j / n : -1 });
    }
  };
  const box = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]];

  for (let layer = 0; layer < 4; layer++) {
    draw(layer, box(-1, -1, 1, 1), 0.026, { alpha: 0.62 });
    for (let i = 1; i < 18; i++) for (let j = 1; j < 18; j++) put(layer, -1 + i / 9, -1 + j / 9, { alpha: 0.2 });
  }

  // electronics: a chip, its pins and four traces
  draw(0, box(-0.3, -0.3, 0.3, 0.3), 0.026, { alpha: 1, lift: 0.03 });
  draw(0, box(-0.2, -0.2, 0.2, 0.2), 0.05, { alpha: 0.7, lift: 0.03 });
  for (let i = -2; i <= 2; i++) {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const at = (r) => [x * r + y * i * 0.11, y * r + x * i * 0.11];
      draw(0, [at(0.33), at(0.42)], 0.03, { alpha: 0.9 });
    }
  }
  [
    [[0.42, 0], [0.62, 0], [0.82, 0.2], [0.82, 0.86]],
    [[-0.42, 0.11], [-0.6, 0.11], [-0.8, -0.1], [-0.8, -0.86]],
    [[0, 0.42], [0, 0.6], [-0.3, 0.86], [-0.8, 0.86]],
    [[0.11, -0.42], [0.11, -0.6], [0.35, -0.84], [0.86, -0.84]],
  ].forEach((trace, i) => draw(0, trace, 0.024, { copper: 1, alpha: 0.75, path: [i * 3, i * 3 + 0.95] }));

  // servers: three flat boxes with vents and a light each
  [-0.6, 0, 0.6].forEach((u, i) => {
    for (const lift of [0, 0.09, 0.18]) {
      const top = lift === 0.18;
      draw(1, box(u - 0.2, -0.72, u + 0.2, 0.72), top ? 0.026 : 0.045, { alpha: top ? 1 : 0.55, lift });
    }
    for (let a = 0; a < 5; a++) {
      for (let b = 0; b < 17; b++) put(1, u - 0.16 + a * 0.08, -0.66 + b * 0.0825, { alpha: 0.42, lift: 0.18 });
    }
    for (let j = 0; j < 16; j++) {
      put(1, u + (rnd() - 0.5) * 0.05, 0.72 + (rnd() - 0.5) * 0.02, { copper: 1, alpha: 1, flow: i * 2 + 0.3, lift: 0.09 });
    }
  });

  // automation: a loop that never ends
  for (const r of [0.62, 0.7]) {
    for (let i = 0; i < 190; i++) {
      const a = i / 190 * TAU;
      put(2, Math.cos(a) * r, Math.sin(a) * r, { copper: 1, alpha: 0.6, flow: i / 190 * 0.98 });
    }
  }
  for (let i = 0; i < 90; i++) {
    const a = i / 90 * TAU;
    put(2, Math.cos(a) * 0.4, Math.sin(a) * 0.4, { alpha: 0.75 });
  }

  // local AI: a small network
  const nodes = [
    [-0.7, -0.5], [-0.7, 0.05], [-0.7, 0.6],
    [0, -0.72], [0, -0.22], [0, 0.28], [0, 0.78],
    [0.7, -0.3], [0.7, 0.35],
  ];
  const links = [
    [0, 3], [0, 4], [1, 4], [1, 5], [2, 5], [2, 6], [1, 3], [2, 4],
    [3, 7], [4, 7], [5, 7], [4, 8], [5, 8], [6, 8],
  ];
  links.forEach(([a, b], i) => {
    const start = i * 5 + (a < 3 ? 0 : 0.45);
    draw(3, [nodes[a], nodes[b]], 0.034, { alpha: 0.6, path: [start, start + (a < 3 ? 0.45 : 0.5)] });
  });
  for (const [u, v] of nodes) {
    for (let i = 0; i < 34; i++) {
      const a = rnd() * TAU, r = 0.07 * Math.sqrt(rnd());
      put(3, u + Math.cos(a) * r, v + Math.sin(a) * r, { alpha: 1 });
    }
  }

  // signals that rise through all four layers
  [[-0.12, 0.1], [0.12, -0.1], [-0.05, -0.12], [0.08, 0.13]].forEach(([u, v], s) => {
    for (let i = 0; i < 110; i++) {
      dots.push([u * WIDTH, (1.5 - i / 109 * 3) * GAP, v * WIDTH, 1, 0.1, i / 109 * 0.98 + s * 3]);
    }
  });

  return fill(dots, () => [
    (rnd() * 2 - 1) * WIDTH, (1.5 - Math.floor(rnd() * 4)) * GAP, (rnd() * 2 - 1) * WIDTH, 0, 0.22, -1,
  ]);
}

/* ---------- line: the thread along the career ---------- */

// track = { width, height, unit, nodes: [{ y, big }] }, measured on the page in pixels;
// unit is the size of one design pixel, which grows on very large screens
function line({ track }) {
  const rnd = random(23);
  const W = track.width || 1, H = track.height || 1, unit = track.unit || 1;
  const dots = [];

  for (const { y, big } of track.nodes) {
    const radius = (big ? 8.5 : 4) * unit;
    for (let i = 0; i < (big ? 210 : 80); i++) {
      const a = rnd() * TAU, r = radius * Math.sqrt(rnd());
      dots.push([Math.cos(a) * r / W * 2, (y + Math.sin(a) * r) / H * 2 - 1, 0, big ? 1 : 0.55, 1, -1]);
    }
  }

  const n = COUNT - dots.length;
  for (let i = 0; i < n; i++) {
    const f = i / n, stray = rnd() < 0.1;
    const x = rnd.bell() * (stray ? 11 : 1.5) * unit;
    dots.push([
      x / W * 2, f * 2 - 1, 0,
      smooth(0.75, 0, f) * 0.7, // copper at the top, where the present is
      stray ? 0.14 + rnd() * 0.22 : 0.3 + rnd() * 0.35,
      (1 - f) * 0.98,           // signals climb from the first job to today
    ]);
  }
  return dots;
}

const BUILD = { mark, globe, lanes, stack, line, signal };

// logo: the path of the monogram as text; track: the career column, see line()
export function buildForm(name, { logo, track }) {
  return BUILD[name]({ logo, track });
}
