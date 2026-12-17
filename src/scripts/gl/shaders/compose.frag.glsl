// Joins two scenes as liquids. Nothing cuts: one scene always pours into the next.
uniform sampler2D tA, tB, tFluid, tEye;
uniform float uMode, uP, uAspect, uTime, uBullet, uFlash, uLinA, uLinB, uEye, uEyeW, uRippleA, uRippleB, uFlow, uGrain, uStill;
varying vec2 vUv;

vec3 srgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec2 rippled(vec2 uv, float on) {
  float y = 0.185;
  if (on < 0.5 || uv.y > y) return uv;
  float d = y - uv.y;
  float n = noise(vec2(uv.x * 9.0, d * 90.0 / (1.0 + d * 10.0) + uTime * 1.3)) - 0.5;
  return uv + vec2(n * d * 0.16, n * d * 0.10);
}
vec3 A(vec2 uv) { vec3 c = texture2D(tA, rippled(uv, uRippleA)).rgb; return uLinA > 0.5 ? srgb(c) : c; }
vec3 B(vec2 uv) { vec3 c = texture2D(tB, rippled(uv, uRippleB)).rgb; return uLinB > 0.5 ? srgb(c) : c; }

void main() {
  vec4 fl = texture2D(tFluid, vUv);
  vec2 push = -fl.xy * uFlow;
  vec2 uv = vUv + push;
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
  vec3 c;

  if (uP <= 0.0) c = A(uv);
  else if (uP >= 1.0) c = B(uv);
  else if (uMode < 0.5) c = mix(A(uv), B(uv), uP);
  else if (uMode < 1.5) {
    // Flood: the waterline climbs the glass and takes us under
    float y = mix(-0.22, 1.30, uP);
    float x = p.x;
    float amp = 0.055 + 0.05 * sin(uP * 3.1416);
    float wave = sin(x * 3.1 + uTime * 1.3) * 0.5 + sin(x * 7.3 - uTime * 2.1) * 0.22 + (fbm(vec2(x * 2.6, uTime * 0.5)) - 0.5) * 2.0;
    float s = y + wave * amp + fl.y * 0.25 - vUv.y;
    // Splash: beads torn off the surface that join back into it
    float bead = fbm(vec2(x * 8.0, vUv.y * 8.0 - uTime * 1.2 - uP * 5.0));
    s = max(s, (bead - 0.66) * 0.5 - (1.0 - smoothstep(-0.30, -0.02, s)) * 0.5);
    float m = smoothstep(-0.0015, 0.0015, s);
    float near = exp(-max(s, 0.0) * 9.0) * m;
    vec2 bend = vec2(fbm(p * 5.0 + uTime * 0.4) - 0.5, fbm(p * 5.0 + 9.0 - uTime * 0.4) - 0.5) * near * 0.16;
    vec3 above = A(uv + vec2(0.0, -0.02 * exp(-abs(s) * 14.0)));
    vec3 below = mix(B(uv + bend), A(uv + bend * 1.6) * vec3(0.42, 0.46, 0.56), near * 0.75);
    c = mix(above, below, m);
    c = mix(c, vec3(0.02, 0.022, 0.03), smoothstep(0.011, 0.002, abs(s + 0.004)));
    c = mix(c, vec3(0.94, 0.95, 0.97), smoothstep(0.006, 0.002, abs(s - 0.011)) * 0.85);
  } else if (uMode < 2.5) {
    // Tear: a round crosses the dark and the ink parts behind it
    float x = p.x / uAspect + 0.5;
    float age = max(uBullet - x - 0.015, 0.0);
    float rough = fbm(vec2(x * 7.0 - uTime * 0.15, p.y * 5.0)) - 0.5;
    float fine = noise(vec2(x * 42.0, p.y * 24.0)) - 0.5;
    float open = 0.030 * smoothstep(0.0, 0.03, age) + pow(age, 1.25) * 0.50;
    open *= 1.0 + rough * 1.5 + fine * 0.28;
    float s = open - abs(p.y + rough * 0.06 * min(age * 4.0, 1.0));
    float m = smoothstep(-0.002, 0.003, s) * step(0.0001, age);
    vec2 bend = vec2(0.0, sign(p.y) * exp(-abs(s) * 16.0) * 0.07 * step(0.0001, age));
    c = mix(A(uv - bend), B(uv + bend * 0.5), m);
    float lit = step(0.0001, age);
    c = mix(c, vec3(0.0, 0.0, 0.008), smoothstep(0.035, 0.0, abs(s + 0.012)) * lit * 0.92);
    c = mix(c, vec3(0.93, 0.90, 0.86), smoothstep(0.006, 0.001, abs(s - 0.004)) * lit * 0.8);
    // Pressure wave ahead of the nose
    float r = length(vec2((x - uBullet) * uAspect + 0.05, p.y * 1.5));
    c += vec3(0.55, 0.52, 0.60) * smoothstep(0.012, 0.0, abs(r - 0.155)) * smoothstep(-0.02, 0.10, x - uBullet + 0.03) * 0.35;
  } else {
    // Pour: the next scene runs down the glass
    float k = vUv.x * uAspect;
    float run = pow(noise(vec2(k * 5.0, 3.0)), 2.0) * 0.55 + noise(vec2(k * 15.0, 8.0)) * 0.12;
    float y = 1.0 - uP * 1.75 + (0.62 - run);
    y += (fbm(vec2(k * 3.0, uTime * 0.3 + vUv.y * 2.0)) - 0.5) * 0.06;
    float s = vUv.y - y;
    float m = smoothstep(-0.002, 0.002, s);
    float near = exp(-max(s, 0.0) * 12.0) * m;
    vec2 bend = vec2((noise(vec2(k * 15.0, vUv.y * 6.0)) - 0.5) * 0.10, 0.05) * near;
    c = mix(A(uv), B(uv + bend), m);
    c = mix(c, c * 0.45, smoothstep(0.016, 0.0, abs(s + 0.006)));
    c = mix(c, vec3(1.0, 0.98, 0.93), smoothstep(0.007, 0.001, abs(s - 0.010)) * 0.6);
  }

  // What the driver saw, floating up in the water
  if (uEye > 0.0) {
    vec2 q = p + vec2(0.0, 0.03) + (fl.xy * uFlow * 2.0);
    q += vec2(sin(q.y * 26.0 + uTime * 2.2), cos(q.x * 19.0 + uTime * 1.8)) * (0.004 + 0.05 * (1.0 - uEye));
    vec2 size = vec2(uEyeW, uEyeW * 0.3154);
    vec2 e = q / size + 0.5;
    vec2 d = abs(q) - size * 0.5 + 0.018;
    float box = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.018;
    float n = fbm(q * 9.0 + 4.0);
    float m = smoothstep(0.0, 0.08, uEye * 1.7 - n * 1.2 - length(q) * 0.35);
    c = mix(c, vec3(0.10, 0.075, 0.08), smoothstep(0.011, 0.009, box) * m);
    c = mix(c, texture2D(tEye, e).rgb, smoothstep(0.001, -0.001, box) * m);
  }

  c = mix(c, vec3(1.0), uFlash);
  float g = hash(floor(vUv * vec2(uAspect, 1.0) * 900.0) + fract(uTime * 0.0) );
  c += (g - 0.5) * uGrain;
  gl_FragColor = vec4(c, 1.0);
}
