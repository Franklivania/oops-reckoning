import gsap from 'gsap';
import { starts, totalScreens } from '../../data/story';

/** Every number the shaders need, as one flat object the timeline writes to. */
export const initial = {
  // world
  horizon: 0.44, zoom: 1, calm: 0, ruinA: 0, ruinB: 0, shipA: 0, shipB: 0, shipY: 0.5, tremor: 0, birds: 0, dim: 0, chop: 1,
  ops: 1, opsY: 0, word: 1, canoe: 1, eye: 0, flash: 0,
  // ink: formed and gone, per figure
  a0: 0, g0: 0, a1: 0, g1: 0, a2: 0, g2: 0, a3: 0, g3: 0, push: 0,
  // joins
  flood: 0, tear: 0, round: -0.35, pour: 0,
  // books
  one: 0, two: 0, pair: 0, sink: 0,
};
export type Story = typeof initial;

export function buildTimeline(s: Story) {
  const t = starts.map;
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } });
  const to = (at: number, dur: number, v: Partial<Story>, ease?: string) => tl.to(s, { ...v, duration: dur, ...(ease ? { ease } : {}) }, at);

  // Morning: the title sinks behind the rooftops as we lean towards the water
  to(0.25, 1.1, { opsY: -0.62 }, 'sine.in');
  to(0.15, 0.45, { word: 0 });
  to(0.3, 0.35, { calm: 0.62 });
  to(0.95, 0.35, { calm: 0 });
  to(0, 2, { zoom: 1.07, horizon: 0.46 });
  to(1.0, 1.5, { birds: 1 }, 'none');

  // Tremor
  to(t.tremor - 0.1, 0.7, { tremor: 1 }, 'power2.out');
  to(t.tremor + 0.2, 0.5, { canoe: 0 });
  to(t.tremor + 0.9, 0.35, { eye: 1 });
  to(t.tremor + 1.65, 0.35, { eye: 0 });
  to(t.tremor + 1.0, 1.4, { dim: 0.75, tremor: 0.35 });

  // The water: tip down until the reflection fills the frame
  to(t.water + 0.5, 1.1, { horizon: 0.9, zoom: 1.0 });
  to(t.water + 0.95, 0.75, { shipB: 1 }, 'power1.inOut');
  to(t.water + 1.3, 0.8, { dim: 1, tremor: 0.8 });

  // 9:00
  to(t.nine + 0.0, 0.07, { flash: 0.85 }, 'power2.in');
  to(t.nine + 0.07, 0.35, { flash: 0 }, 'power2.out');
  to(t.nine + 0.02, 0.55, { ruinA: 1, ruinB: 1 }, 'power1.out');
  to(t.nine, 0.4, { shipA: 1, tremor: 1.6, chop: 2 });
  to(t.nine + 0.5, 0.95, { flood: 1 }, 'sine.in');

  // Ink: each figure is already dissolving as the next one forms
  const i = t.ink;
  to(i + 0.0, 4.2, { push: 1 }, 'none');
  to(i + 0.15, 0.7, { a0: 1 }, 'power1.out');
  to(i + 1.15, 0.75, { g0: 1 }, 'power1.in');
  to(i + 1.45, 0.7, { a1: 1 }, 'power1.out');
  to(i + 2.4, 0.7, { g1: 1 }, 'power1.in');
  to(i + 2.55, 0.9, { a2: 1 }, 'power1.out');
  to(i + 2.72, 0.9, { a3: 1 }, 'power1.out');

  // The round
  to(i + 3.65, 1.0, { round: 1.45 }, 'none');
  to(i + 3.65, 1.12, { tear: 1 }, 'none');

  // Books
  const b = t.books;
  to(b + 0.1, 0.75, { one: 1 }, 'power2.out');
  to(b + 1.6, 0.6, { two: 1 });
  to(b + 2.85, 0.5, { pair: 1 });
  to(b + 3.55, 0.7, { sink: 1 }, 'sine.in');

  // The question: the same view, turned inside out. The city is gone; the
  // water still remembers the morning.
  const q = t.question;
  tl.set(s, { ruinB: 0, shipB: 0, dim: 0, tremor: 0, chop: 1, zoom: 1.02, horizon: 0.44, shipY: 0.5 }, b + 1);
  to(q - 0.35, 0.95, { pour: 1 }, 'none');
  to(q + 0.5, 0.5, { calm: 0.42 });
  to(q + 1.35, 1.05, { horizon: 0.9, calm: 0.8 });
  to(totalScreens + 0.05, 0.4, { horizon: 1.04 });
  tl.set({}, {}, totalScreens + 1.2);
  return tl;
}
