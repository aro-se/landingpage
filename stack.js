// Technology stack for the Strategy & Technology chapter: four floating layers
// seen from slightly above, bottom to top hardware (circuit board), servers,
// automation (a running loop) and AI (a small node network). Copper signals
// rise through all of them. Stateless: every frame is computed from t alone.

const INK = '243, 241, 237';
const COPPER = '201, 138, 91';

const GRID = 9;           // faint dots per side on every layer
const SIGNALS = 5;

// circuit traces on the board, in layer coordinates (-1..1)
const TRACES = [
  [[0.25, 0], [0.6, 0], [0.6, 0.5], [0.9, 0.5]],
  [[-0.25, 0.1], [-0.55, 0.1], [-0.55, -0.45], [-0.9, -0.45]],
  [[0, 0.25], [0, 0.65], [-0.4, 0.65], [-0.4, 0.9]],
  [[0.1, -0.25], [0.1, -0.7], [0.7, -0.7]],
];

// AI layer: nodes and the edges between them
const NODES = [[-0.6, -0.3], [-0.55, 0.4], [-0.1, -0.6], [0, 0.05], [0.05, 0.6], [0.55, -0.35], [0.6, 0.35]];
const EDGES = [[0, 2], [0, 3], [1, 3], [1, 4], [2, 3], [2, 5], [3, 5], [3, 6], [4, 6], [5, 6]];

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// points evenly spaced along a polyline
function along(path, step) {
  const out = [];
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 0; k < n; k++) out.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  }
  out.push(path[path.length - 1]);
  return out;
}

const TRACE_DOTS = TRACES.flatMap((p) => along(p, 0.08));
const CHIP_DOTS = along([[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25], [-0.25, -0.25]], 0.1);

export function drawStack(ctx, size, t) {
  const cx = size / 2;
  const cy = size / 2;
  const L = size * 0.24;                       // half size of a layer
  const gap = size * 0.19;                     // vertical distance between layers
  const r0 = Math.max(0.8, size / 380);
  const yaw = 0.62 + 0.22 * Math.sin(t * 0.5); // gentle sway, never edge-on
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  // layer point -> screen; depth > 0 is towards the viewer
  const at = (layer, u, v) => {
    const x = u * cosY - v * sinY;
    const d = u * sinY + v * cosY;
    const bob = Math.sin(t * 0.9 + layer * 1.3) * size * 0.006;
    return [cx + x * L, cy + d * L * 0.42 - (layer - 1.5) * gap + bob, d];
  };
  const ink = (a, depth) => `rgba(${INK}, ${a * (0.75 + 0.25 * depth)})`;
  const line = (a, b, color) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.lineWidth = Math.max(0.8, size / 520);

  for (let layer = 0; layer < 4; layer++) {
    // the plane itself: a faint dot grid
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const u = -1 + (2 * i) / (GRID - 1);
        const v = -1 + (2 * j) / (GRID - 1);
        const [x, y, d] = at(layer, u, v);
        dot(ctx, x, y, r0 * 0.8, ink(0.16, d));
      }
    }

    if (layer === 0) {
      // hardware: a chip with traces running out to the edges
      TRACE_DOTS.forEach(([u, v]) => { const [x, y, d] = at(0, u, v); dot(ctx, x, y, r0, ink(0.45, d)); });
      CHIP_DOTS.forEach(([u, v]) => { const [x, y, d] = at(0, u, v); dot(ctx, x, y, r0 * 1.2, ink(0.75, d)); });
    } else if (layer === 1) {
      // servers: three racks with blinking status lights
      [-0.5, 0, 0.5].forEach((v, k) => {
        for (let u = -0.7; u <= 0.62; u += 0.07) { const [x, y, d] = at(1, u, v); dot(ctx, x, y, r0 * 1.1, ink(0.55, d)); }
        const on = Math.sin(t * 5 + k * 2.1) > 0.4;
        const [x, y] = at(1, 0.78, v);
        dot(ctx, x, y, r0 * 1.8, `rgba(${COPPER}, ${on ? 1 : 0.3})`);
      });
    } else if (layer === 2) {
      // automation: a loop with a runner going round
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2;
        const [x, y, d] = at(2, Math.cos(a) * 0.62, Math.sin(a) * 0.62);
        dot(ctx, x, y, r0, ink(0.45, d));
      }
      for (let k = 0; k < 4; k++) {
        const a = t * 2.4 - k * 0.12;
        const [x, y] = at(2, Math.cos(a) * 0.62, Math.sin(a) * 0.62);
        dot(ctx, x, y, r0 * (2 - k * 0.35), `rgba(${COPPER}, ${1 - k * 0.25})`);
      }
    } else {
      // AI: a small network whose nodes pulse
      const pts = NODES.map(([u, v]) => at(3, u, v));
      EDGES.forEach(([a, b]) => line(pts[a], pts[b], ink(0.28, (pts[a][2] + pts[b][2]) / 2)));
      pts.forEach(([x, y, d], k) => {
        const pulse = 1 + 0.35 * Math.sin(t * 2.2 + k * 1.7);
        dot(ctx, x, y, r0 * 1.8 * pulse, ink(0.85, d));
      });
    }
  }

  // signals rising from the chip through every layer
  for (let s = 0; s < SIGNALS; s++) {
    const f = (t * 0.35 + s / SIGNALS) % 1;
    const u = -0.15 + 0.3 * ((s * 0.37) % 1);
    const v = -0.15 + 0.3 * ((s * 0.61) % 1);
    for (let k = 0; k < 4; k++) {
      const layerPos = Math.max(0, f * 3 - k * 0.06);
      const [x, y] = at(layerPos, u, v);
      dot(ctx, x, y, r0 * (1.7 - k * 0.3), `rgba(${COPPER}, ${(1 - k * 0.28) * Math.min(1, (1 - f) * 4)})`);
    }
  }
}
