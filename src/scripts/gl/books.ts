import * as THREE from 'three';

const W = 1.42;
const H = 2;

const backdrop = /* glsl */ `
varying vec2 vUv; uniform float uTime, uOne, uTwo, uAspect, uX1, uX2;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y);
  if (p.y < 0.185) p.y = 0.37 - p.y;
  float n = noise(p * 2.2 + vec2(uTime * 0.05, -uTime * 0.04)) * 0.6 + noise(p * 5.0 - uTime * 0.05) * 0.4;
  vec2 a = p - vec2(uX1, 0.56), b = p - vec2(uX2, 0.56);
  vec3 c = vec3(0.0030, 0.0034, 0.0065) + vec3(0.016, 0.015, 0.027) * n * n;
  c += vec3(0.62, 0.255, 0.085) * uOne * (exp(-dot(a, a) * 11.0) * 0.62 + exp(-dot(a, a) * 2.6) * 0.16) * (0.35 + n * 1.2);
  c += vec3(0.075, 0.42, 0.20) * uTwo * (exp(-dot(b, b) * 11.0) * 0.55 + exp(-dot(b, b) * 2.6) * 0.14) * (0.35 + n * 1.2);
  if (vUv.y < 0.185) c *= 0.55;
  c += vec3(0.05, 0.05, 0.06) * smoothstep(0.004, 0.0, abs(vUv.y - 0.185)) * (uOne + uTwo + 0.4);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Both volumes as objects standing in dark water. */
export class Books {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  one = new THREE.Group();
  two = new THREE.Group();
  private mirror = new THREE.Group();
  private back: THREE.ShaderMaterial;
  private warm = new THREE.PointLight('#ffb765', 0, 12, 1.4);
  private green = new THREE.PointLight('#7dffb0', 0, 12, 1.4);
  readonly water = -1.32;

  constructor(covers: { one: THREE.Texture; two: THREE.Texture; twoBack: THREE.Texture }) {
    this.back = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: backdrop,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uOne: { value: 0 }, uTwo: { value: 0 }, uAspect: { value: 1 }, uX1: { value: 0 }, uX2: { value: 0 } },
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.back);
    plate.frustumCulled = false;
    plate.renderOrder = -1;
    this.scene.add(plate);

    const key = new THREE.DirectionalLight('#fff6e8', 2.5);
    key.position.set(1.5, 2.5, 5);
    this.scene.add(key, new THREE.AmbientLight('#b9bfd6', 0.95), this.warm, this.green);
    this.warm.position.set(-1.8, 0.4, -1.1);
    this.green.position.set(1.8, 0.4, -1.1);

    this.one.add(this.build(covers.one, null, 'VOL 1', 0.085));
    this.two.add(this.build(covers.two, covers.twoBack, 'VOL 2', 0.15));
    this.scene.add(this.one, this.two, this.mirror);
    for (const b of [this.one, this.two]) {
      // Books break the surface: nothing shows through it from either side
      const m = b.clone(true);
      const a = b.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>;
      const c = m.children[0] as typeof a;
      c.material = a.material.map((x) => Object.assign(x.clone(), { clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, -1, 0), this.water)] }));
      for (const x of a.material) x.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.water)];
      this.mirror.add(m);
    }
    this.mirror.scale.y = -1;
    this.mirror.position.y = this.water * 2;
  }

  private build(front: THREE.Texture, back: THREE.Texture | null, name: string, depth: number) {
    const board = (map: THREE.Texture | null, color = '#ffffff') =>
      new THREE.MeshStandardMaterial({ map, color, roughness: 0.48, metalness: 0 });
    const pages = new THREE.MeshStandardMaterial({ map: this.edges(), roughness: 0.95 });
    const spine = board(this.spine(name, depth));
    const g = new THREE.BoxGeometry(W, H, depth);
    return new THREE.Mesh(g, [pages, spine, pages, pages, board(front), board(back, back ? '#ffffff' : '#343240')]);
  }

  private canvas(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    paint(el.getContext('2d')!);
    const t = new THREE.CanvasTexture(el);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  private edges() {
    return this.canvas(64, 64, (c) => {
      c.fillStyle = '#efe9dc';
      c.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 64; i += 3) {
        c.fillStyle = `rgba(90,74,56,${0.12 + 0.2 * Math.abs(Math.sin(i * 12.9))})`;
        c.fillRect(i, 0, 1, 64);
      }
    });
  }
  private spine(name: string, depth: number) {
    const w = Math.round((1024 * depth) / H);
    return this.canvas(w, 1024, (c) => {
      c.fillStyle = '#08090c';
      c.fillRect(0, 0, w, 1024);
      c.translate(w / 2, 512);
      c.rotate(Math.PI / 2);
      c.fillStyle = '#fdfdfb';
      c.textBaseline = 'middle';
      c.font = `${w * 0.62}px Bungee`;
      c.textAlign = 'left';
      c.fillText('OPS RECKONING', -470, 0);
      c.textAlign = 'right';
      c.fillText(name, 470, 0);
    });
  }

  update(s: { x1: number; y1: number; r1: number; z1: number; x2: number; y2: number; r2: number; z2: number; warm: number; green: number }, time: number) {
    const [m1, m2] = this.mirror.children;
    const bob = (p: number) => Math.sin(time * 0.8 + p) * 0.022;
    this.one.position.set(s.x1, s.y1 + bob(0), s.z1);
    this.one.rotation.set(0, s.r1 + Math.sin(time * 0.45) * 0.035, Math.sin(time * 0.6) * 0.008);
    this.two.position.set(s.x2, s.y2 + bob(2), s.z2);
    this.two.rotation.set(0, s.r2 + Math.sin(time * 0.45 + 1) * 0.035, Math.sin(time * 0.6 + 2) * 0.008);
    m1.position.copy(this.one.position);
    m1.rotation.copy(this.one.rotation);
    m2.position.copy(this.two.position);
    m2.rotation.copy(this.two.rotation);
    this.warm.intensity = s.warm * 6;
    this.green.intensity = s.green * 5;
    this.warm.position.x = s.x1 - 1.1;
    this.green.position.x = s.x2 + 1.1;
    const u = this.back.uniforms;
    const v = new THREE.Vector3();
    this.camera.updateMatrixWorld();
    u.uX1.value = v.copy(this.one.position).project(this.camera).x * 0.5 * this.camera.aspect;
    u.uX2.value = v.copy(this.two.position).project(this.camera).x * 0.5 * this.camera.aspect;
    u.uTime.value = time;
    u.uOne.value = s.warm;
    u.uTwo.value = s.green;
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.position.z = 6.5;
    // Put the waterline at 18.5% of the screen, matching the shaders
    const half = Math.tan(THREE.MathUtils.degToRad(14)) * this.camera.position.z;
    this.camera.position.y = this.water + half * (1 - 0.185 * 2);
    this.camera.updateProjectionMatrix();
    this.back.uniforms.uAspect.value = aspect;
  }
}
