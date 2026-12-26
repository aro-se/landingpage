import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildForm, COUNT, FORMS } from '../forms.js';

// a plain disc stands in for the monogram, which only a browser can rasterise
const mask = { size: 200, filled: (x, y) => Math.hypot(x - 100, y - 100) < 80 };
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
    const dots = buildForm(name, { mask, track });
    assert.equal(dots.length, COUNT);
    assert.ok(dots.every((d) => d.length === 6 && d.every(Number.isFinite)));
  });

  test(`${name} is identical every time it is built`, () => {
    assert.deepEqual(buildForm(name, { mask, track }), buildForm(name, { mask, track }));
  });
}

test('the globe marks Berlin and reaches Japan', () => {
  const dots = buildForm('globe', { mask, track });
  for (const [place, lat, lon] of [['Berlin', 52.5, 13.4], ['Tokyo', 35.7, 139.7]]) {
    const [x, y, z] = onGlobe(lat, lon, 0.955);
    const close = dots.filter((d) => d[3] === 1 && d[4] === 1 && Math.hypot(d[0] - x, d[1] - y, d[2] - z) < 0.03);
    assert.ok(close.length >= 20, `${place}: ${close.length} dots`);
  }
});

test('the career line puts dots next to every marked row', () => {
  const dots = buildForm('line', { mask, track });
  for (const node of track.nodes) {
    const close = dots.filter((d) => d[4] === 1 && Math.abs((d[1] + 1) / 2 * track.height - node.y) <= 9);
    assert.ok(close.length >= 60, `row at ${node.y}: ${close.length} dots`);
  }
});

test('the career line survives a page that has no size yet', () => {
  const dots = buildForm('line', { mask, track: { width: 0, height: 0, unit: 1, nodes: [{ y: 0, big: true }] } });
  assert.equal(dots.length, COUNT);
  assert.ok(dots.every((d) => d.every(Number.isFinite)));
});
