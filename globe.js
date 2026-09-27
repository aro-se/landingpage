// Dotted globe for the International Leadership chapter: land as dots, copper
// markers where the team and DoorDash sit, arcs from Berlin with running packets.
import { LAND_DOTS } from './globe-data.js';

const INK = '243, 241, 237';
const COPPER = '201, 138, 91';

const HOME = { lat: 52.5, lon: 13.4 };            // Berlin
const PLACES = [
  { lat: 37.8, lon: -122.4 },                     // San Francisco (DoorDash)
  { lat: 40.7, lon: -74.0 },                      // New York
  { lat: 33.4, lon: -111.9 },                     // Tempe, AZ
  { lat: 51.5, lon: -0.1 },                       // London
  { lat: 55.7, lon: 12.6 },                       // Copenhagen
  { lat: 60.2, lon: 24.9 },                       // Helsinki
  { lat: 47.5, lon: 19.0 },                       // Budapest
  { lat: 45.8, lon: 21.2 },                       // Timisoara
  { lat: 41.7, lon: 44.8 },                       // Tbilisi
  { lat: 32.1, lon: 34.8 },                       // Tel Aviv
];

const TILT = 25 * Math.PI / 180;                  // look slightly down onto the north
const LAND = LAND_DOTS.map(([lat, lon]) => toVec(lat, lon));
const ARCS = PLACES.map((p) => arcPoints(toVec(HOME.lat, HOME.lon), toVec(p.lat, p.lon)));

function toVec(lat, lon) {
  const la = lat * Math.PI / 180;
  const lo = lon * Math.PI / 180;
  return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
}

// great-circle points between a and b, lifted off the surface in the middle
function arcPoints(a, b, steps = 48) {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const omega = Math.acos(Math.min(1, Math.max(-1, dot)));
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const s1 = Math.sin((1 - f) * omega) / Math.sin(omega);
    const s2 = Math.sin(f * omega) / Math.sin(omega);
    const lift = 1 + 0.18 * Math.sin(Math.PI * f) * (omega / Math.PI);
    pts.push([(a[0] * s1 + b[0] * s2) * lift, (a[1] * s1 + b[1] * s2) * lift, (a[2] * s1 + b[2] * s2) * lift]);
  }
  return pts;
}

// rotate around the vertical axis by lon0, then tilt; returns [x, y, depth]
function project(v, sinL, cosL) {
  const x = v[0] * cosL - v[2] * sinL;
  const z = v[0] * sinL + v[2] * cosL;
  const y = v[1] * Math.cos(TILT) - z * Math.sin(TILT);
  const d = v[1] * Math.sin(TILT) + z * Math.cos(TILT);
  return [x, y, d];
}

export function drawGlobe(ctx, size, t) {
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.4;
  const dotR = Math.max(0.8, size / 380);

  // swing between "Americas in view" and "Caucasus in view"; Berlin stays in front
  const lon0 = (-17.5 + 37.5 * Math.sin(t * 0.6)) * Math.PI / 180;
  const sinL = Math.sin(lon0);
  const cosL = Math.cos(lon0);
  const toScreen = (p) => [cx + p[0] * R, cy - p[1] * R];

  for (const v of LAND) {
    const p = project(v, sinL, cosL);
    if (p[2] < -0.15) continue;
    const a = p[2] > 0 ? 0.22 + 0.6 * p[2] : 0.08;
    const [sx, sy] = toScreen(p);
    ctx.beginPath();
    ctx.arc(sx, sy, dotR * (0.7 + 0.5 * Math.max(0, p[2])), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${INK}, ${a})`;
    ctx.fill();
  }

  ctx.lineWidth = Math.max(1.1, size / 380);
  ARCS.forEach((arc, k) => {
    const proj = arc.map((v) => project(v, sinL, cosL));
    for (let i = 1; i < proj.length; i++) {
      const p0 = proj[i - 1];
      const p1 = proj[i];
      const depth = (p0[2] + p1[2]) / 2;
      if (depth < -0.05) continue;
      const [x0, y0] = toScreen(p0);
      const [x1, y1] = toScreen(p1);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = `rgba(${COPPER}, ${0.45 + 0.5 * Math.max(0, depth)})`;
      ctx.stroke();
    }
    // a packet running from Berlin outwards
    const f = (t * 0.25 + k / PLACES.length) % 1;
    const pk = proj[Math.round(f * (proj.length - 1))];
    if (pk[2] > 0) {
      const [px, py] = toScreen(pk);
      ctx.beginPath();
      ctx.arc(px, py, dotR * 2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 214, 180, 0.95)`;
      ctx.fill();
    }
  });

  [HOME, ...PLACES].forEach((place, i) => {
    const p = project(toVec(place.lat, place.lon), sinL, cosL);
    if (p[2] < 0) return;
    const [sx, sy] = toScreen(p);
    const r = dotR * (i === 0 ? 2.5 : 1.9);
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.9, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${COPPER}, 0.2)`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${COPPER}, 1)`;
    ctx.fill();
  });
}
