const endpoint = import.meta.env.PUBLIC_NOTIFY_ENDPOINT as string | undefined;

export function setUpSignUp() {
  const form = document.getElementById('notify-form') as HTMLFormElement;
  const button = document.getElementById('fire') as HTMLButtonElement;
  const status = document.getElementById('form-status')!;
  const done = document.getElementById('notify-done')!;
  const field = (n: string) => form.elements.namedItem(n) as HTMLInputElement;

  const rules: Record<string, (v: string) => string> = {
    name: (v) => (v ? '' : 'Enter your name.'),
    email: (v) => (!v ? 'Enter your email address.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Check the email address. It should look like name@example.com.'),
    phone: (v) => (!v || /^\+?[\d\s()-]{7,24}$/.test(v) ? '' : 'Use digits only, for example +234 800 000 0000.'),
  };
  const check = (n: string) => {
    const input = field(n);
    const note = document.getElementById(`${n}-error`)!;
    const message = rules[n](input.value.trim());
    note.textContent = message;
    note.hidden = !message;
    input.setAttribute('aria-invalid', String(!!message));
    if (message) input.setAttribute('aria-describedby', note.id);
    else input.removeAttribute('aria-describedby');
    return !message;
  };
  for (const n in rules) field(n).addEventListener('input', () => field(n).getAttribute('aria-invalid') === 'true' && check(n));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.getAttribute('aria-busy') === 'true') return;
    const bad = Object.keys(rules).filter((n) => !check(n));
    if (bad.length) return field(bad[0]).focus();
    if (!endpoint) {
      status.textContent = 'Sign-up isn’t connected yet, so nothing was sent. Please try again later.';
      console.warn('Set PUBLIC_NOTIFY_ENDPOINT in .env (see README).');
      return;
    }
    button.setAttribute('aria-busy', 'true');
    status.textContent = 'Sending…';
    try {
      // FormData keeps this a simple request, which Apps Script needs
      const res = await fetch(endpoint, { method: 'POST', body: new FormData(form) });
      const out = (await res.json()) as { ok?: boolean };
      if (!res.ok || !out.ok) throw new Error('rejected');
      status.textContent = '';
      await fire(button);
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
    } catch {
      status.textContent = 'That didn’t go through. Check your connection and press Notify me again.';
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
}

/** The payoff: the button you pressed is a round, so it fires. */
async function fire(button: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const nose = button.querySelector<HTMLElement>('.nose')!;
  const r = nose.getBoundingClientRect();
  const shot = nose.cloneNode() as HTMLElement;
  const holder = document.createElement('span');
  holder.className = 'bullet';
  Object.assign(holder.style, { position: 'fixed', zIndex: '30', left: `${r.left}px`, top: `${r.top}px`, height: `${r.height}px`, pointerEvents: 'none' });
  Object.assign(shot.style, { width: `${r.width}px`, height: `${r.height}px`, margin: '0' });
  holder.append(shot);
  document.body.append(holder);
  button.classList.add('fired');
  dispatchEvent(new CustomEvent('ops:fired', { detail: { x: r.left / innerWidth, y: (r.top + r.height / 2) / innerHeight } }));
  button.animate([{ transform: 'none' }, { transform: 'translateX(-26px) rotate(-2deg)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.1,.8,.3,1)' });
  await holder.animate([{ transform: 'none' }, { transform: `translateX(${innerWidth - r.left + 80}px)` }], { duration: 620, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).finished;
  holder.remove();
}
