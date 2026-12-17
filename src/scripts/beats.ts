import { starts, type SectionId } from '../data/story';

interface Line {
  el: HTMLElement;
  words: HTMLElement[];
  from: number;
  to: number;
  shown?: boolean;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - Math.pow(1 - n, 3);

/** Words surface and sink one after another, tied to scroll like everything else. */
export class Beats {
  private lines: Line[] = [];

  constructor(private still: boolean) {
    document.querySelectorAll<HTMLElement>('[data-from]').forEach((el) => {
      const id = el.closest<HTMLElement>('[data-section]')!.dataset.section as SectionId;
      const base = starts.map[id];
      this.lines.push({
        el,
        words: el.matches('p.beat') && !still ? this.split(el) : [el],
        from: base + Number(el.dataset.from),
        to: base + Number(el.dataset.to),
      });
    });
  }

  private split(el: HTMLElement) {
    const text = el.textContent!.trim();
    el.setAttribute('aria-label', text);
    el.setAttribute('role', 'text');
    el.textContent = '';
    return text.split(' ').flatMap((w, i, all) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = w;
      el.append(s, i < all.length - 1 ? ' ' : '');
      return s;
    });
  }

  update(t: number) {
    for (const l of this.lines) {
      const on = t > l.from && t < l.to;
      if (on !== l.shown) {
        l.shown = on;
        l.el.style.visibility = on ? 'visible' : 'hidden';
      }
      if (!on) continue;
      const span = Math.min(0.3, (l.to - l.from) * 0.36);
      const n = l.words.length;
      l.words.forEach((w, i) => {
        const lag = n > 1 ? (i / (n - 1)) * span * 0.5 : 0;
        const a = l.from < 0 ? 1 : clamp((t - l.from - lag) / (span * 0.5));
        const b = clamp((t - (l.to - span) - lag) / (span * 0.5));
        const v = ease(a) * (1 - b * b);
        w.style.opacity = v.toFixed(3);
        if (!this.still) {
          const y = (1 - ease(a)) * 0.45 - b * b * 0.4;
          w.style.transform = y ? `translateY(${y.toFixed(3)}em)` : '';
        }
      });
    }
  }
}
