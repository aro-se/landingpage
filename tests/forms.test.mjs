import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildForm, COUNT, FORMS } from '../forms.js';

const logo = readFileSync(new URL('../favicon.svg', import.meta.url), 'utf8').match(/ d="([^"]+)"/)[1];
const track = {
  width: 32,
  height: 900,
  unit: 1,
  nodes: [{ y: 20, big: true }, { y: 400, big: false }, { y: 880, big: true }],
};

const onGlobe = (lat, lon, radius) => {
  const a = lat * Math.PI / 180, b = lon * Math.PI / 180;
  return [Math.cos(a) * Math.sin(b) * radius, -Math.sin(a) * radius, Math.cos(a) * Math.cos(b) * radius];
};

for (const name of FORMS) {
  test(`${name} has ${COUNT} dots made of six finite numbers`, () => {
    const dots = buildForm(name, { logo, track });
    assert.equal(dots.length, COUNT);
    assert.ok(dots.every((d) => d.length === 6 && d.every(Number.isFinite)));
  });

  test(`${name} is identical every time it is built`, () => {
    assert.deepEqual(buildForm(name, { logo, track }), buildForm(name, { logo, track }));
  });
}

test('the globe marks Berlin and reaches Japan', () => {
  const dots = buildForm('globe', { logo, track });
  for (const [place, lat, lon] of [['Berlin', 52.5, 13.4], ['Tokyo', 35.7, 139.7]]) {
    const [x, y, z] = onGlobe(lat, lon, 0.955);
    const close = dots.filter((d) => d[3] === 1 && d[4] === 1 && Math.hypot(d[0] - x, d[1] - y, d[2] - z) < 0.03);
    assert.ok(close.length >= 20, `${place}: ${close.length} dots`);
  }
});

test('the career line puts dots next to every marked row', () => {
  const dots = buildForm('line', { logo, track });
  for (const node of track.nodes) {
    const close = dots.filter((d) => d[4] === 1 && Math.abs((d[1] + 1) / 2 * track.height - node.y) <= 9);
    assert.ok(close.length >= 60, `row at ${node.y}: ${close.length} dots`);
  }
});

test('the career line survives a page that has no size yet', () => {
  const dots = buildForm('line', { logo, track: { width: 0, height: 0, unit: 1, nodes: [{ y: 0, big: true }] } });
  assert.equal(dots.length, COUNT);
  assert.ok(dots.every((d) => d.every(Number.isFinite)));
});

test('the monogram fills the strokes of the logo and leaves its openings empty', () => {
  // places on the logo, from 0 to 1, and the same places inside the shape's box
  const strokes = { 'ring, left': [0.071, 0.5], 'ring, bottom': [0.5, 0.929], 'right leg': [0.625, 0.45], 'left leg': [0.44, 0.3] };
  const openings = { 'upper left': [0.229, 0.312], right: [0.78, 0.45], bottom: [0.459, 0.725], 'inside the A': [0.5, 0.33] };
  const dots = buildForm('mark', { logo, track });
  const near = ([x, y]) => dots.filter((d) =>
    Math.hypot(d[0] - (x * 2 - 1) / 0.9 * 0.93, d[1] - (y * 2 - 1) / 0.9 * 0.93) < 0.035).length;
  for (const [name, place] of Object.entries(strokes)) assert.ok(near(place) >= 12, `${name}: ${near(place)} dots`);
  for (const [name, place] of Object.entries(openings)) assert.equal(near(place), 0, name);
});
