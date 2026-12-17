import * as THREE from 'three';
import { Fluid } from './fluid';
import { Books } from './books';
import { Round } from './bullet';
import { composeFrag, inkFrag, vertex, worldFrag } from './glsl';
import { buildTimeline, initial, type Story } from './timeline';
import { starts } from '../../data/story';

const art = {
  tFar: 'city-far-day', tMid: 'city-mid-day', tNear: 'city-near-day',
  tFarR: 'city-far-ruin', tMidR: 'city-mid-ruin', tNearR: 'city-near-ruin',
  tCloud: 'cloud-low', tCloudH: 'cloud-high', tShip: 'ship', tOps: 'title-ops', tWord: 'title-reckoning', tCanoe: 'canoe',
  tEye: 'eye', tA: 'sergeant', tB: 'alien', tC: 'coat', tD: 'hood',
  one: 'cover-1', two: 'cover-2', twoBack: 'cover-2-back',
} as const;
type Art = Record<keyof typeof art, THREE.Texture>;

/** Width over height of each ink figure. */
const shape = [1180 / 1556, 1180 / 1224, 904 / 1874, 733 / 2194];
const { map } = starts;
const floodEnd = map.nine + 1.45;
const tearStart = map.ink + 3.65;
const tearEnd = tearStart + 1.12;
const pourStart = map.question - 0.35;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export class Stage {
  story: Story = { ...initial };
  private timeline = buildTimeline(this.story);
  private renderer: THREE.WebGLRenderer;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private flat = new THREE.Scene();
  private cam = new THREE.Camera();
  private world!: THREE.ShaderMaterial;
  private ink!: THREE.ShaderMaterial;
  private compose!: THREE.ShaderMaterial;
  private books!: Books;
  private round = new Round();
  private fluid!: Fluid;
  private targets!: { world: THREE.WebGLRenderTarget; ink: THREE.WebGLRenderTarget; books: THREE.WebGLRenderTarget };
  private aspect = 1;
  private scale = 1;
  private slow = 0;
  private frames = 0;
  private pointer = { x: 0.5, y: 0.5, seen: false };
  time = 0;

  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the final shader does its own encoding
    this.renderer.autoClear = false;
    this.renderer.localClippingEnabled = true;
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
  }

  async load(progress: (n: number) => void) {
    const loader = new THREE.TextureLoader();
    const keys = Object.keys(art) as (keyof typeof art)[];
    let done = 0;
    const most = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const list = await Promise.all(
      keys.map(async (k) => {
        const t = await loader.loadAsync(`/art/${art[k]}.webp`);
        const cover = k === 'one' || k === 'two' || k === 'twoBack';
        t.colorSpace = cover ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = cover ? most : 2;
        t.premultiplyAlpha = false;
        progress(++done / keys.length);
        return [k, t] as const;
      }),
    );
    this.build(Object.fromEntries(list) as Art);
  }

  private material(fragmentShader: string, values: Record<string, unknown>) {
    const uniforms = Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }]));
    return new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  }

  private build(t: Art) {
    const { tFar, tMid, tNear, tFarR, tMidR, tNearR, tCloud, tCloudH, tShip, tOps, tWord, tCanoe } = t;
    const f = { tFluid: null, uAspect: 1, uTime: 0, uFlow: 0 };
    this.world = this.material(worldFrag, {
      ...f, tFar, tMid, tNear, tFarR, tMidR, tNearR, tCloud, tCloudH, tShip, tOps, tWord, tCanoe,
      uHorizon: 0, uZoom: 1, uRuinA: 0, uRuinB: 0, uShipA: 0, uShipB: 0, uShipY: 0, uTremor: 0, uBirds: 0, uDim: 0, uChop: 1,
      uOps: 1, uOpsY: 0, uOpsW: 1, uWord: 1, uWordY: 0, uSpan: 3, uCanoe: 1, uCalm: 0,
    });
    this.ink = this.material(inkFrag, {
      ...f, tA: t.tA, tB: t.tB, tC: t.tC, tD: t.tD,
      uBox: shape.map(() => new THREE.Vector4()),
      uLife: shape.map(() => new THREE.Vector2()),
    });
    this.compose = this.material(composeFrag, {
      ...f, tA: null, tB: null, tEye: t.tEye, uMode: 0, uP: 0, uBullet: -1, uFlash: 0, uLinA: 0, uLinB: 0,
      uEye: 0, uEyeW: 0.6, uRippleA: 0, uRippleB: 0, uGrain: 0.035,
    });
    this.books = new Books(t);
    const rt = (type: THREE.TextureDataType, depth: boolean, samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: depth, samples });
    this.targets = {
      world: rt(THREE.UnsignedByteType, false),
      ink: rt(THREE.UnsignedByteType, false),
      books: rt(THREE.HalfFloatType, true, 4),
    };
    const small = Math.min(innerWidth, innerHeight) < 620;
    this.fluid = new Fluid((m, to) => this.pass(m, to), small ? 96 : 144, innerWidth / innerHeight);
    this.resize();
    for (const m of [this.world, this.ink, this.compose]) {
      this.quad.material = m;
      this.renderer.compile(this.flat, this.cam);
    }
    this.renderer.compile(this.books.scene, this.books.camera);
  }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.flat, this.cam);
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.aspect = w / h;
    const dpr = Math.min(devicePixelRatio || 1, w < 760 ? 2 : 1.6) * this.scale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    this.targets.world.setSize(W, H);
    this.targets.ink.setSize(Math.round(W * 0.8), Math.round(H * 0.8));
    this.targets.books.setSize(W, H);
    this.books.resize(this.aspect);
    this.fluid.resize(this.aspect);
    for (const m of [this.world, this.ink, this.compose]) m.uniforms.uAspect.value = this.aspect;
  }

  /** x and y in 0..1 from the top left */
  move(x: number, y: number) {
    const p = this.pointer;
    const dx = x - p.x;
    const dy = p.y - y;
    if (p.seen && !this.still) this.fluid?.push(x, 1 - y, dx * 26 * this.aspect, dy * 26, 0.0035);
    this.pointer = { x, y, seen: true };
  }

  /** Scrolling drags the water with it */
  drag(v: number) {
    if (this.still || Math.abs(v) < 0.002) return;
    const n = Math.max(-0.9, Math.min(0.9, v * 9));
    this.fluid.push(0.15 + Math.random() * 0.7, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.5 * n, n, 0.03);
  }

  splash(x: number, y: number, fx: number, fy: number) {
    if (!this.still) this.fluid.push(x, 1 - y, fx, fy, 0.012);
  }

  private tune(dt: number) {
    // Trade resolution for smoothness on slower machines
    this.frames++;
    if (this.frames < 40) return;
    this.slow = mix(this.slow, dt, 0.04);
    if (this.slow > 1 / 38 && this.scale > 0.5) {
      this.scale = Math.max(0.5, this.scale * 0.82);
      this.slow = 0;
      this.frames = 0;
      this.resize();
    }
  }

  render(at: number, dt: number) {
    const s = this.story;
    this.timeline.time(at, true);
    if (!this.still) {
      this.time += dt;
      this.tune(dt);
      const x = s.round;
      if (at > tearStart && at < tearEnd && x > 0 && x < 1) this.fluid.push(x, 0.5 + (Math.random() - 0.5) * 0.03, 1.6, (Math.random() - 0.5) * 2.4, 0.003);
      this.fluid.step(Math.min(dt, 1 / 30));
    }
    const t = this.time;
    const flow = this.still ? 0 : 0.05;
    for (const m of [this.world, this.ink, this.compose]) {
      m.uniforms.tFluid.value = this.fluid.texture;
      m.uniforms.uTime.value = t;
      m.uniforms.uFlow.value = flow;
    }
    const gl = this.targets;
    const needWorld = at < floodEnd || at > pourStart;
    const needInk = at > map.nine + 0.5 && at < tearEnd;
    const needBooks = at > tearStart && at < pourStart + 0.95;
    if (needWorld) this.drawWorld(s);
    if (needInk) this.drawInk(s);
    if (needBooks) this.drawBooks(s, t);

    const u = this.compose.uniforms;
    const join = (a: 'world' | 'ink' | 'books', b: 'world' | 'ink' | 'books', mode: number, p: number) => {
      u.tA.value = gl[a].texture;
      u.tB.value = gl[b].texture;
      u.uLinA.value = u.uRippleA.value = a === 'books' ? 1 : 0;
      u.uLinB.value = u.uRippleB.value = b === 'books' ? 1 : 0;
      u.uMode.value = this.still ? 0 : mode;
      u.uP.value = p;
    };
    if (at < floodEnd) join('world', 'ink', 1, s.flood);
    else if (at < tearEnd) join('ink', 'books', 2, s.tear);
    else join('books', 'world', 3, s.pour);
    u.uBullet.value = s.round;
    u.uFlash.value = this.still ? 0 : s.flash;
    u.uEye.value = s.eye;
    u.uEyeW.value = Math.min(this.aspect * 0.86, 0.95);
    this.pass(this.compose, null);

    if (!this.still && s.round > -0.3 && s.round < 1.4 && at < tearEnd) {
      this.round.update(s.round, this.aspect, t);
      this.renderer.render(this.round.scene, this.round.camera);
    }
  }

  private drawWorld(s: Story) {
    const u = this.world.uniforms;
    const tall = this.aspect < 1;
    const span = tall ? 2.15 : 3;
    const w = Math.min(this.aspect * (tall ? 0.94 : 0.64), 1.1);
    u.uHorizon.value = s.horizon + (tall && s.horizon < 0.5 ? 0.05 : 0);
    u.uZoom.value = s.zoom;
    u.uRuinA.value = s.ruinA; u.uRuinB.value = s.ruinB;
    u.uShipA.value = s.shipA; u.uShipB.value = s.shipB; u.uShipY.value = s.shipY - (tall ? 0.06 : 0);
    u.uTremor.value = this.still ? 0 : s.tremor;
    u.uBirds.value = this.still ? 0 : s.birds;
    u.uDim.value = s.dim; u.uChop.value = s.chop;
    u.uSpan.value = span; u.uOpsW.value = w;
    u.uOps.value = s.ops; u.uOpsY.value = (tall ? 0.34 : 0.33) + s.opsY;
    if (s.opsY < -0.6) u.uOps.value = 0;
    u.uWord.value = s.word; u.uWordY.value = -0.05 - w * 0.075;
    u.uCalm.value = s.calm;
    u.uCanoe.value = tall ? 0 : s.canoe;
    this.pass(this.world, this.targets.world);
  }

  private drawInk(s: Story) {
    const u = this.ink.uniforms;
    const a = this.aspect;
    const tall = a < 1;
    const box = (i: number, x: number, y: number, h: number) => {
      const k = Math.min(1, (a * 1.12) / (h * shape[i]));
      (u.uBox.value as THREE.Vector4[])[i].set(x, y, h * shape[i] * k, h * k);
    };
    const near = this.still ? 0 : s.push;
    box(0, tall ? 0 : a * 0.21, tall ? 0.1 : -0.02, 0.98 + s.a0 * 0.16 + near * 0.35);
    box(1, tall ? 0 : -a * 0.21, tall ? 0.12 : 0.0, 0.84 + s.a1 * 0.06 + near * 0.12);
    const gap = Math.min(0.36, a * 0.25);
    box(2, tall ? -a * 0.2 : -gap, tall ? 0.07 : -0.12, tall ? 0.76 : 1.32);
    box(3, tall ? a * 0.27 : gap, tall ? 0.04 : -0.17, tall ? 0.72 : 1.32);
    const l = u.uLife.value as THREE.Vector2[];
    l[0].set(s.a0, s.g0); l[1].set(s.a1, s.g1); l[2].set(s.a2, s.g2); l[3].set(s.a3, s.g3);
    this.pass(this.ink, this.targets.ink);
  }

  private drawBooks(s: Story, t: number) {
    const a = this.aspect;
    const tall = a < 1;
    const side = tall ? 0 : Math.min(1.2, a * 0.6);
    const lift = tall ? 0.4 : 0.12;
    const depth = tall ? -1.9 : 0;
    const { one, two, pair, sink } = s;
    // Side by side, stepping back as far as a narrow screen needs
    const apart = tall ? 0.78 : 0.98;
    const pz = Math.min(-0.35, 6.5 - 1.64 / (0.2493 * a));
    const spin = this.still ? 0 : 1;
    const rest = (v: number, down = 3.4) => mix(-down, lift, v);
    this.books.update(
      {
        x1: mix(-side, -apart, pair),
        y1: mix(rest(one * (1 - two)), tall ? 0.35 : 0.1, pair) - sink * 3.4,
        z1: mix(depth, pz, pair),
        r1: mix(mix(mix(-2.1 * spin, 0.36, one), 1.7 * spin, two), 0.24, pair),
        x2: mix(side * 0.9, apart, pair),
        y2: mix(rest(two), tall ? 0.35 : 0.1, pair) - sink * 3.4,
        z2: mix(depth, pz, pair),
        r2: mix(mix(2.3 * spin, -0.36, two), -0.24, pair),
        warm: one * Math.max(1 - two, pair) * (1 - sink),
        green: two * (1 - sink),
      },
      t,
    );
    this.renderer.setRenderTarget(this.targets.books);
    this.renderer.clear();
    this.renderer.render(this.books.scene, this.books.camera);
  }
}
