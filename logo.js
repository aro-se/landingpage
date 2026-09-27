// The AS monogram as dots, for the hero and contact chapters. Every time the
// form is shown, scattered dots fly in and assemble the logo; then a quiet
// ring circles it (hero) or copper signal rings pulse outwards (contact).
// The logo shape is sampled once from the SVG path already on the page.

const INK = '243, 241, 237';
const COPPER = '201, 138, 91';

const SAMPLE = 1090;      // viewBox size of the logo path
const STEP = 27;          // dot spacing in logo units
const LOGO = 0.34;        // logo diameter as a share of the canvas
const ASSEMBLE = 1.4;     // seconds for one dot to fly in
const STAGGER = 0.8;      // spread of start delays in seconds

let dots = null;

function sampleLogo() {
  const d = document.querySelector('.orb-mark path').getAttribute('d');
  const c = document.createElement('canvas');
  c.width = SAMPLE;
  c.height = SAMPLE;
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, -1, 0, SAMPLE); // same flip as the SVG's matrix
  ctx.fill(new Path2D(d), 'evenodd');
  const alpha = ctx.getImageData(0, 0, SAMPLE, SAMPLE).data;
  const out = [];
  let row = 0;
  for (let y = STEP / 2; y < SAMPLE; y += STEP * 0.87, row++) {
    // offset every other row: a hex packing reads smoother than a square grid
    for (let x = STEP / 2 + (row % 2) * (STEP / 2); x < SAMPLE; x += STEP) {
      if (alpha[(Math.round(y) * SAMPLE + Math.round(x)) * 4 + 3] > 128) {
        out.push([x / SAMPLE - 0.5, y / SAMPLE - 0.5]);
      }
    }
  }
  return out;
}

function hash(i, k) {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const easeOut = (x) => 1 - Math.pow(1 - x, 4);

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function ringOfDots(ctx, cx, cy, radius, count, r, color, turn) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + turn;
    dot(ctx, cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, r, color);
  }
}

// mode: 'orbit' (hero) or 'signal' (contact)
export function makeLogo(mode) {
  return (ctx, size, t, age) => {
    if (!dots) dots = sampleLogo();
    const cx = size / 2;
    const cy = size / 2;
    const scale = size * LOGO;
    const r0 = Math.max(1, size / 360);

    dots.forEach(([u, v], i) => {
      const delay = hash(i, 1) * STAGGER;
      const p = easeOut(Math.min(1, Math.max(0, (age - delay) / ASSEMBLE)));
      if (p <= 0) return;
      const ang = hash(i, 2) * Math.PI * 2;
      const dist = size * (0.3 + 0.2 * hash(i, 3));
      const sx = cx + Math.cos(ang) * dist;
      const sy = cy + Math.sin(ang) * dist;
      const tx = cx + u * scale;
      const ty = cy + v * scale;
      const shimmer = p < 1 ? 1 : 0.85 + 0.15 * Math.sin(t * 3 + i * 0.7);
      dot(ctx, sx + (tx - sx) * p, sy + (ty - sy) * p, r0, `rgba(${INK}, ${p * shimmer})`);
    });

    const settled = Math.min(1, Math.max(0, (age - ASSEMBLE) / 0.8));
    if (settled <= 0) return;

    if (mode === 'orbit') {
      ringOfDots(ctx, cx, cy, size * 0.36, 48, r0, `rgba(${INK}, ${0.35 * settled})`, t * 0.4);
      ringOfDots(ctx, cx, cy, size * 0.44, 6, r0 * 1.6, `rgba(${COPPER}, ${0.8 * settled})`, -t * 0.25);
    } else {
      // signal rings: copper circles leaving the logo one after another
      for (let k = 0; k < 3; k++) {
        const f = ((age - ASSEMBLE) / 3.2 + k / 3) % 1;
        const radius = size * (0.2 + 0.26 * f);
        const a = settled * (1 - f) * 0.8;
        ringOfDots(ctx, cx, cy, radius, Math.round(40 + 60 * f), r0 * 1.1, `rgba(${COPPER}, ${a})`, k);
      }
    }
  };
}
