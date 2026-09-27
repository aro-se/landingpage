import Lenis from 'https://cdn.jsdelivr.net/npm/lenis@1.3.26/dist/lenis.mjs';
import { createOrb } from './orb.js';

const { gsap, ScrollTrigger, SplitText } = window;
gsap.registerPlugin(ScrollTrigger, SplitText);

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'power4.out'; // ≈ cubic-bezier(0.23, 1, 0.32, 1)

// ---------- smooth scroll ----------
if (!reduce) {
  const lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ---------- copper lights ----------
// positions in viewport units, per chapter; a = main light, b = counter light
const LIGHTS = {
  hero:       { a: [50, -8, 0.4],  b: [85, 115, 0.15] },
  leadership: { a: [-6, 45, 0.7],  b: [95, 105, 0.2] },
  operations: { a: [108, 38, 0.4], b: [15, 95, 0.12] },
  technology: { a: [50, 112, 0.6], b: [92, 8, 0.2] },
  career:     { a: [30, -25, 0.2], b: [80, 125, 0.08] },
  contact:    { a: [50, -8, 0.4],  b: [85, 115, 0.15] },
};

const lightA = document.querySelector('.bg-light--a');
const lightB = document.querySelector('.bg-light--b');
const chapters = [...document.querySelectorAll('.chapter')];

function lightVars([x, y, o]) {
  return { x: `${x}vw`, y: `${y}vh`, opacity: o };
}

function setLights(name) {
  gsap.set(lightA, lightVars(LIGHTS[name].a));
  gsap.set(lightB, lightVars(LIGHTS[name].b));
}

setLights('hero');

// ---------- orb follows the chapter in the middle of the screen ----------
const orb = createOrb(document.querySelector('.orb-stage'));
orb.setState('hero');
chapters.forEach((ch) => {
  ScrollTrigger.create({
    trigger: ch, start: 'top center', end: 'bottom center',
    onToggle: (self) => { if (self.isActive) orb.setState(ch.dataset.chapter); },
  });
});

chapters.forEach((ch, i) => {
  const name = ch.dataset.chapter;
  if (reduce) {
    ScrollTrigger.create({
      trigger: ch, start: 'top center', end: 'bottom center',
      onToggle: (self) => { if (self.isActive) setLights(name); },
    });
    return;
  }
  if (i === 0) return;
  const prev = chapters[i - 1].dataset.chapter;
  // chapters are at least 100vh tall, so these ranges never overlap
  const range = { trigger: ch, start: 'top bottom', end: 'top 30%', scrub: 0.6 };
  gsap.fromTo(lightA, lightVars(LIGHTS[prev].a),
    { ...lightVars(LIGHTS[name].a), ease: 'none', immediateRender: false, scrollTrigger: range });
  gsap.fromTo(lightB, lightVars(LIGHTS[prev].b),
    { ...lightVars(LIGHTS[name].b), ease: 'none', immediateRender: false, scrollTrigger: { ...range } });
});

// ---------- text reveals (once) ----------
if (!reduce) {
  chapters.forEach((ch) => {
    const items = [];
    ch.querySelectorAll('[data-reveal]').forEach((el) => {
      if (el.hasAttribute('data-split')) {
        items.push(...new SplitText(el, { type: 'lines', linesClass: 'line' }).lines);
      } else {
        items.push(el);
      }
    });
    if (!items.length) return;
    gsap.from(items, {
      opacity: 0,
      y: 24,
      duration: 0.6,
      ease: EASE,
      stagger: 0.06,
      scrollTrigger: { trigger: ch, start: 'top 75%', once: true },
    });
  });
}
