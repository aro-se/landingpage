import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8');
const pages = ['index.html', '404.html'];
const scripts = readdirSync(root).filter((f) => f.endsWith('.js'));

// everything a browser would fetch: src, stylesheet and icon links, url() and imports.
// Links a visitor may click (<a href>) and rel="canonical" are not fetched.
function fetched(file) {
  const s = read(file).replace(/url\("data:[^"]*"\)/g, '');
  const found = [];
  if (file.endsWith('.html')) {
    for (const [tag] of s.matchAll(/<(?:script|img|link|source|iframe|video|audio)\b[^>]*>/g)) {
      if (/rel="canonical"/.test(tag)) continue;
      const m = tag.match(/\b(?:src|href)="([^"]+)"/);
      if (m) found.push(m[1]);
    }
  }
  if (file.endsWith('.css')) for (const m of s.matchAll(/url\(["']?([^"')]+)["']?\)|@import\s+["']([^"']+)/g)) found.push(m[1] ?? m[2]);
  if (file.endsWith('.js')) for (const m of s.matchAll(/(?:from\s+|import\s+|import\()["']([^"']+)["']/g)) found.push(m[1]);
  return found;
}
const assets = () => [...new Set([...pages, 'style.css', ...scripts].flatMap(fetched))];
const local = (url) => url.replace(/^\.?\//, '');
const visible = (file) => read(file).replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');

test('loads nothing from other servers', () => {
  assert.deepEqual(assets().filter((url) => /^(?:[a-z]+:)?\/\//i.test(url)), []);
});

test('every file the page asks for exists and is copied into the image', () => {
  const copied = read('Dockerfile').split('\n').filter((l) => l.startsWith('COPY ')).flatMap((l) => l.split(/\s+/).slice(1, -1));
  const inImage = (file) => copied.some((c) => c === file || (c.endsWith('/') && file.startsWith(c)));
  for (const file of [...pages, 'og.jpg', 'robots.txt', 'sitemap.xml', ...assets().map(local)]) {
    assert.ok(existsSync(root + file), `${file} is missing`);
    assert.ok(inImage(file), `${file} is not in the Dockerfile`);
  }
  for (const file of copied) assert.ok(existsSync(root + file), `the Dockerfile copies ${file}, which does not exist`);
});

test('offers no CV download and shows no address to scrapers', () => {
  for (const file of pages) {
    assert.doesNotMatch(read(file), /\.pdf|\bpdf\b|download/i, file);
    assert.doesNotMatch(read(file), /[\w.+-]+@schlak\.de/i, file);
  }
});

test('keeps title, description, canonical and structured data', () => {
  const s = read('index.html');
  const middot = '\u00b7';
  assert.ok(s.includes(`<title>Alexander Schlak ${middot} Team Lead Enterprise Operations, Europe</title>`));
  assert.ok(s.includes('<meta name="description" content="Alexander Schlak, Team Lead Enterprise Operations Europe at Wolt in Berlin. Leading IT service operations across more than 20 countries.">'));
  assert.ok(s.includes('<link rel="canonical" href="https://schlak.it/">'));
  assert.ok(s.includes('<meta property="og:image" content="https://schlak.it/og.jpg">'));
  const person = JSON.parse(s.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(person['@type'], 'Person');
  assert.equal(person.jobTitle, 'Team Lead Enterprise Operations, Europe');
  assert.deepEqual(person.sameAs, ['https://www.linkedin.com/in/alexander-schlak/', 'https://github.com/aro-se']);
});

test('has no inline script and no inline style, so the security policy can be strict', () => {
  for (const file of pages) {
    const s = read(file);
    for (const [, attrs, body] of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      assert.ok(body.trim() === '' || attrs.includes('application/ld+json'), `${file}: inline script`);
    }
    assert.doesNotMatch(s, /<style\b|\sstyle="|\son\w+="/, file);
  }
  const policy = read('security-headers.conf').match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? '';
  for (const rule of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "frame-ancestors 'none'"]) {
    assert.ok(policy.includes(rule), `missing: ${rule}`);
  }
  assert.doesNotMatch(policy, /unsafe|https?:/);
});

test('uses no dash as punctuation', () => {
  for (const file of pages) assert.doesNotMatch(visible(file), /[\u2013\u2014]/, file);
});

test('stays under 300 KB', () => {
  const size = ['index.html', 'style.css', ...scripts, ...assets().map(local)]
    .filter((f, i, all) => all.indexOf(f) === i)
    .reduce((sum, f) => sum + statSync(root + f).size, 0);
  assert.ok(size < 300_000, `${Math.round(size / 1000)} KB`);
});
