/** Water, a far-off hum and one shot, all synthesised. Silent until asked. */
export function setUpSound() {
  const button = document.getElementById('sound') as HTMLButtonElement;
  let ctx: AudioContext | undefined;
  let parts: { water: GainNode; tone: BiquadFilterNode; hum: GainNode; master: GainNode } | undefined;
  let on = false;
  button.hidden = !('AudioContext' in window);

  const build = () => {
    const c = (ctx = new AudioContext());
    const master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    const buf = c.createBuffer(1, c.sampleRate * 6, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0, b = 0; i < d.length; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = b * 3.2 * (0.7 + 0.3 * Math.sin((i / d.length) * Math.PI * 6));
    }
    const noise = c.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    const water = c.createGain();
    noise.connect(tone).connect(water).connect(master);
    noise.start();
    const hum = c.createGain();
    hum.gain.value = 0;
    for (const [f, g] of [[46, 0.5], [46.7, 0.5], [92.4, 0.16], [138, 0.06]]) {
      const o = c.createOscillator();
      const v = c.createGain();
      o.frequency.value = f;
      v.gain.value = g;
      o.connect(v).connect(hum);
      o.start();
    }
    hum.connect(master);
    parts = { water, tone, hum, master };
  };

  button.addEventListener('click', () => {
    on = !on;
    if (!ctx) build();
    void ctx!.resume();
    parts!.master.gain.setTargetAtTime(on ? 0.8 : 0, ctx!.currentTime, 0.3);
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'Sound on' : 'Sound off';
  });

  return {
    update(t: number) {
      if (!on || !ctx || !parts) return;
      const now = ctx.currentTime;
      const dread = t < 1.6 ? 0 : t < 6.2 ? (t - 1.6) / 4.6 : t < 12 ? 0.8 : t < 16 ? 0.3 : 0.12;
      parts.hum.gain.setTargetAtTime(dread * 0.34, now, 0.4);
      parts.water.gain.setTargetAtTime(t > 7 && t < 12 ? 0.5 : 0.34, now, 0.4);
      parts.tone.frequency.setTargetAtTime(t > 7 && t < 12 ? 240 : 900, now, 0.4);
    },
    shot() {
      if (!on || !ctx || !parts) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(190, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 0.35);
      g.gain.setValueAtTime(0.9, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      o.connect(g).connect(parts.master);
      o.start(now);
      o.stop(now + 0.75);
    },
  };
}
