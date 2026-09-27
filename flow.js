// Ticket flow for the IT Service Operations chapter: tickets drift in from all
// sides, get sorted onto three ownership lanes (queue, approvals, hardware),
// travel along them in order and resolve in copper at the end.
// Stateless: every frame is computed from t alone, like the orb engine.

const INK = '243, 241, 237';
const COPPER = '201, 138, 91';

const TICKETS = 90;
const PERIOD = 2.2;            // life of one ticket in clock units (~6 s real time)
const LANES = [-0.24, 0, 0.24];  // lane offsets as a share of the radius
const LANE_START = -0.55;
const LANE_END = 0.55;
const RIM_DOTS = 96;

function hash(i, k) {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawFlow(ctx, size, t) {
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.42;
  const r0 = Math.max(0.8, size / 380);

  // faint rim: keeps the orb silhouette of the other chapters
  for (let i = 0; i < RIM_DOTS; i++) {
    const a = (i / RIM_DOTS) * Math.PI * 2 + t * 0.05;
    dot(ctx, cx + Math.cos(a) * R, cy + Math.sin(a) * R, r0 * 0.8, `rgba(${INK}, 0.2)`);
  }

  // lane guides
  const step = Math.max(5, size / 70);
  LANES.forEach((ly) => {
    const y = cy + ly * R;
    for (let x = cx + LANE_START * R; x <= cx + LANE_END * R; x += step) {
      dot(ctx, x, y, r0 * 0.8, `rgba(${INK}, 0.16)`);
    }
  });

  for (let i = 0; i < TICKETS; i++) {
    const phase = t / PERIOD + i / TICKETS;
    const cycle = Math.floor(phase);
    const u = phase - cycle;
    const lane = LANES[i % LANES.length];
    const laneY = cy + lane * R;
    const entryX = cx + LANE_START * R;

    if (u < 0.55) {
      // drift in from a random point on the rim, wobbling on the way
      const f = easeInOut(u / 0.55);
      const ang = hash(i, cycle) * Math.PI * 2;
      const sx = cx + Math.cos(ang) * R;
      const sy = cy + Math.sin(ang) * R;
      const ctrlX = cx + (hash(i, cycle + 0.5) - 0.5) * R * 1.2;
      const ctrlY = cy + (hash(i, cycle + 0.7) - 0.5) * R * 1.2;
      const x = (1 - f) * (1 - f) * sx + 2 * (1 - f) * f * ctrlX + f * f * entryX;
      const y = (1 - f) * (1 - f) * sy + 2 * (1 - f) * f * ctrlY + f * f * laneY;
      const wob = Math.sin(t * 9 + i) * (1 - f) * R * 0.03;
      dot(ctx, x + wob, y - wob, r0 * 1.6, `rgba(${INK}, ${0.45 + 0.4 * f})`);
    } else if (u < 0.9) {
      // ordered: along the lane, evenly and on time
      const f = easeInOut((u - 0.55) / 0.35);
      const x = entryX + f * (LANE_END - LANE_START) * R;
      dot(ctx, x, laneY, r0 * 1.8, `rgba(${INK}, 0.95)`);
    } else {
      // resolved: a short copper flash at the end of the lane
      const f = (u - 0.9) / 0.1;
      const x = cx + LANE_END * R + f * R * 0.04;
      dot(ctx, x, laneY, r0 * (1.8 + 2.4 * f), `rgba(${COPPER}, ${1 - f})`);
    }
  }
}
