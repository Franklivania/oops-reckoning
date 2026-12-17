import Lenis from 'lenis';
import { clock, sections, starts, totalScreens } from '../data/story';
import { Beats } from './beats';
import { setUpSignUp } from './signup';
import { setUpSound } from './sound';

const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Views that stand in for the moving shot when someone asks for less motion. */
const poses = [0, 1.5, 3.3, 5.7, 6.55, 8.5, 9.9, 11.1, 13, 14.4, 15.3, 16.9, 19];

/** Converts scroll position to screens, section by section. */
function scrollMap() {
  const marks = sections.map((s) => ({ el: document.getElementById(s.id)!, at: starts.map[s.id] as number, len: s.length as number }));
  marks.push({ el: document.getElementById('notify')!, at: totalScreens, len: 1 });
  let tops: number[] = [];
  let heights: number[] = [];
  const measure = () => {
    tops = marks.map((m) => m.el.getBoundingClientRect().top + scrollY);
    heights = marks.map((m) => m.el.offsetHeight);
  };
  measure();
  const at = () => {
    let i = marks.length - 1;
    while (i > 0 && scrollY < tops[i]) i--;
    return Math.max(0, marks[i].at + Math.min(1.2, (scrollY - tops[i]) / heights[i]) * marks[i].len);
  };
  return { measure, at };
}

async function start() {
  setUpSignUp();
  if (!root.classList.contains('gl')) return;

  const { Stage } = await import('./gl/stage');
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const loader = document.getElementById('loader')!;
  const stage = new Stage(canvas, still);
  await Promise.all([
    stage.load((n) => loader.style.setProperty('--loaded', String(n))),
    document.fonts.load('40px Bungee').catch(() => {}),
  ]);

  const beats = new Beats(still);
  const map = scrollMap();
  const face = document.getElementById('clock')!;
  const hud = document.querySelector('.hud')!;
  const cta = document.getElementById('hud-cta')!;
  const sound = setUpSound();

  const lenis = still ? null : new Lenis({ lerp: 0.095, anchors: { duration: 2.4 } });
  addEventListener('resize', () => {
    stage.resize();
    map.measure();
  });
  new ResizeObserver(() => map.measure()).observe(document.body);
  addEventListener('pointermove', (e) => stage.move(e.clientX / innerWidth, e.clientY / innerHeight), { passive: true });
  addEventListener('ops:fired', (e) => {
    const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
    for (let i = 0; i < 7; i++) stage.splash(x + (i * (1 - x)) / 7, y, 3.2, (Math.random() - 0.5) * 1.6);
    sound.shot();
  });

  let last = performance.now();
  let t = map.at();
  let before = scrollY;
  let pose = -1;
  let time = '-';

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (document.hidden) return void (last = now);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    lenis?.raf(now);

    const goal = map.at();
    t = still ? goal : t + (goal - t) * (1 - Math.exp(-dt * 14));
    if (still) {
      const next = poses.reduce((best, p, i) => (Math.abs(p - t) < Math.abs(poses[best] - t) ? i : best), 0);
      if (next !== pose) {
        const first = pose < 0;
        pose = next;
        canvas.style.transition = 'opacity .25s';
        canvas.style.opacity = '0';
        setTimeout(() => {
          stage.render(poses[pose], 0);
          canvas.style.opacity = '1';
        }, first ? 0 : 250);
      }
    } else {
      stage.drag((scrollY - before) / innerHeight);
      stage.render(t, dt);
    }
    before = scrollY;

    beats.update(t);
    sound.update(t);
    const i = clock.findLastIndex((c) => t >= c.at);
    const shown = t > 11.7 || t < 0.6 ? '' : clock[Math.max(0, i)].time;
    if (shown !== time) {
      time = shown;
      if (shown) face.textContent = shown;
      face.style.opacity = shown ? '1' : '0';
    }
    root.classList.toggle('dark-scene', t > 3.9 && t < 16.15);
    cta.classList.toggle('away', t < 0.55);
    hud.classList.toggle('away', t > totalScreens - 0.45);
  };

  stage.render(t, 0);
  requestAnimationFrame(frame);
  root.classList.remove('loading');
}

start().catch((e) => {
  // Anything wrong with WebGL: fall back to the plain page, never a blank one
  console.error(e);
  root.classList.remove('gl', 'loading', 'dark-scene');
});
