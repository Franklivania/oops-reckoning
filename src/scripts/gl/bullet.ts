import * as THREE from 'three';

/** The round that crosses the dark. Same proportions and metals as the buttons. */
export class Round {
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 0.5, -0.5, -5, 5);
  private body = new THREE.Group();
  private mat: THREE.ShaderMaterial;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 n; varying vec3 o; void main(){ vec3 r = vec3(position.x, 0.0, position.z); r = normalize(r / max(length(r), 1e-5) + vec3(0.0, smoothstep(0.1, 0.255, position.y) * 1.6, 0.0)); n = normalize(normalMatrix * r); o = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        precision highp float; varying vec3 n; varying vec3 o; uniform float uSpin;
        void main(){
          vec3 N = normalize(n); float y = N.y * 0.5 + 0.5;
          float copper = smoothstep(0.095, 0.10, o.y);
          vec3 lo = mix(vec3(0.34,0.20,0.045), vec3(0.27,0.10,0.05), copper);
          vec3 mid = mix(vec3(0.80,0.58,0.22), vec3(0.70,0.37,0.28), copper);
          vec3 hi = mix(vec3(1.0,0.94,0.74), vec3(1.0,0.83,0.72), copper);
          vec3 c = mix(lo, mid, smoothstep(0.08, 0.60, y));
          c = mix(c, hi, smoothstep(0.80, 0.90, y) * (1.0 - smoothstep(0.93, 1.0, y) * 0.55));
          c = mix(c, vec3(0.36,0.35,0.47), smoothstep(0.16, 0.0, y) * 0.7);
          float a = atan(o.x, o.z) + uSpin;
          if (copper > 0.5 && o.y < 0.17) c *= 0.78 + 0.22 * smoothstep(-0.15, 0.15, sin(a * 6.0 + o.y * 60.0));
          c = mix(vec3(0.05,0.035,0.03), c, smoothstep(0.10, 0.34, N.z));
          gl_FragColor = vec4(c, 1.0);
        }`,
      uniforms: { uSpin: { value: 0 } },
    });
    const v = (r: number, y: number) => new THREE.Vector2(r, y);
    const pts = [v(0, -0.2), v(0.058, -0.2), v(0.06, -0.196), v(0.06, -0.182), v(0.047, -0.176), v(0.047, -0.166), v(0.058, -0.158), v(0.057, 0.097), v(0.052, 0.1)];
    for (let i = 1; i <= 22; i++) {
      const t = i / 22;
      pts.push(v(0.052 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.16) / 0.84), 2.1))), 0.1 + t * 0.155));
    }
    this.body.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), this.mat));
    this.body.rotation.z = -Math.PI / 2;
    this.scene.add(this.body);
  }

  update(x: number, aspect: number, time: number) {
    this.camera.left = -aspect / 2;
    this.camera.right = aspect / 2;
    this.camera.updateProjectionMatrix();
    const s = Math.min(1.25, 0.55 + aspect * 0.45);
    this.body.scale.setScalar(s);
    this.body.position.set((x - 0.5) * aspect - 0.2 * s, Math.sin(time * 1.4) * 0.004, 0);
    this.body.rotation.z = -Math.PI / 2 + Math.sin(time * 1.1) * 0.012;
    this.mat.uniforms.uSpin.value = x * 26 + time * 2;
  }
}
