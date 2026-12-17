import * as THREE from 'three';
import { vertex } from './glsl';

/**
 * A small stable-fluids solver. Every scene samples its velocity, so a moving
 * pointer, a fast scroll or a passing round pushes the whole picture about as
 * if it were one sheet of water.
 */
const pre = 'precision highp float; varying vec2 vUv; uniform vec2 px; uniform float aspect;\n';
const frags = {
  splat: `uniform sampler2D tV; uniform vec2 at, force; uniform float radius;
    void main(){ vec2 d = (vUv - at) * vec2(aspect, 1.0); gl_FragColor = vec4(texture2D(tV, vUv).xy + force * exp(-dot(d, d) / radius), 0.0, 1.0); }`,
  advect: `uniform sampler2D tV; uniform float dt, keep;
    void main(){ vec2 v = texture2D(tV, vUv).xy; vec2 b = vUv - v * dt / vec2(aspect, 1.0); gl_FragColor = vec4(texture2D(tV, b).xy * keep, 0.0, 1.0); }`,
  curl: `uniform sampler2D tV; uniform float dt;
    float c(vec2 u){ return texture2D(tV, u + vec2(px.x, 0)).y - texture2D(tV, u - vec2(px.x, 0)).y - texture2D(tV, u + vec2(0, px.y)).x + texture2D(tV, u - vec2(0, px.y)).x; }
    void main(){ float o = c(vUv); vec2 g = vec2(abs(c(vUv + vec2(0, px.y))) - abs(c(vUv - vec2(0, px.y))), abs(c(vUv - vec2(px.x, 0))) - abs(c(vUv + vec2(px.x, 0))));
      g /= length(g) + 1e-4; gl_FragColor = vec4(clamp(texture2D(tV, vUv).xy + g * o * 9.0 * dt, -4.0, 4.0), 0.0, 1.0); }`,
  div: `uniform sampler2D tV;
    void main(){ gl_FragColor = vec4(0.5 * (texture2D(tV, vUv + vec2(px.x, 0)).x - texture2D(tV, vUv - vec2(px.x, 0)).x + texture2D(tV, vUv + vec2(0, px.y)).y - texture2D(tV, vUv - vec2(0, px.y)).y)); }`,
  jacobi: `uniform sampler2D tP, tD;
    void main(){ gl_FragColor = vec4((texture2D(tP, vUv + vec2(px.x, 0)).x + texture2D(tP, vUv - vec2(px.x, 0)).x + texture2D(tP, vUv + vec2(0, px.y)).x + texture2D(tP, vUv - vec2(0, px.y)).x - texture2D(tD, vUv).x) * 0.25); }`,
  project: `uniform sampler2D tV, tP;
    void main(){ vec2 g = 0.5 * vec2(texture2D(tP, vUv + vec2(px.x, 0)).x - texture2D(tP, vUv - vec2(px.x, 0)).x, texture2D(tP, vUv + vec2(0, px.y)).x - texture2D(tP, vUv - vec2(0, px.y)).x); gl_FragColor = vec4(texture2D(tV, vUv).xy - g, 0.0, 1.0); }`,
};
type Pass = keyof typeof frags;

export class Fluid {
  private mats = {} as Record<Pass, THREE.ShaderMaterial>;
  private vel: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private pre: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private dive: THREE.WebGLRenderTarget;
  private queue: { x: number; y: number; fx: number; fy: number; r: number }[] = [];
  private quiet = 0;

  constructor(
    private draw: (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => void,
    private height: number,
    aspect: number,
  ) {
    const w = Math.round(height * aspect);
    const make = () =>
      new THREE.WebGLRenderTarget(w, height, { type: THREE.HalfFloatType, depthBuffer: false });
    this.vel = [make(), make()];
    this.pre = [make(), make()];
    this.dive = make();
    for (const k of Object.keys(frags) as Pass[]) {
      this.mats[k] = new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: pre + frags[k],
        depthTest: false,
        depthWrite: false,
        uniforms: {
          px: { value: new THREE.Vector2(1 / w, 1 / height) },
          aspect: { value: aspect },
          tV: { value: null },
          tP: { value: null },
          tD: { value: null },
          at: { value: new THREE.Vector2() },
          force: { value: new THREE.Vector2() },
          radius: { value: 0.004 },
          dt: { value: 0 },
          keep: { value: 1 },
        },
      });
    }
  }

  get texture() {
    return this.vel[0].texture;
  }

  resize(aspect: number) {
    const w = Math.round(this.height * aspect);
    for (const t of [...this.vel, ...this.pre, this.dive]) t.setSize(w, this.height);
    for (const m of Object.values(this.mats)) {
      m.uniforms.px.value.set(1 / w, 1 / this.height);
      m.uniforms.aspect.value = aspect;
    }
  }

  push(x: number, y: number, fx: number, fy: number, r = 0.004) {
    if (this.queue.length < 12) this.queue.push({ x, y, fx, fy, r });
    this.quiet = 0;
  }

  private run(k: Pass, to: THREE.WebGLRenderTarget, set: Record<string, unknown>) {
    const u = this.mats[k].uniforms;
    for (const n in set) u[n].value = set[n];
    this.draw(this.mats[k], to);
  }

  step(dt: number) {
    // Still water costs nothing
    this.quiet += dt;
    if (this.quiet > 5) return;
    const v = this.vel;
    const flip = () => v.reverse();
    for (const s of this.queue) {
      this.mats.splat.uniforms.at.value.set(s.x, s.y);
      this.mats.splat.uniforms.force.value.set(s.fx, s.fy);
      this.run('splat', v[1], { tV: v[0].texture, radius: s.r });
      flip();
    }
    this.queue.length = 0;
    this.run('curl', v[1], { tV: v[0].texture, dt });
    flip();
    this.run('advect', v[1], { tV: v[0].texture, dt, keep: Math.exp(-dt * 1.15) });
    flip();
    this.run('div', this.dive, { tV: v[0].texture });
    for (let i = 0; i < 12; i++) {
      this.run('jacobi', this.pre[1], { tP: this.pre[0].texture, tD: this.dive.texture });
      this.pre.reverse();
    }
    this.run('project', v[1], { tV: v[0].texture, tP: this.pre[0].texture });
    flip();
  }
}
