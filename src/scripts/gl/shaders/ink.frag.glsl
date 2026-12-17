// Under the surface. Figures form out of drifting ink and dissolve back into it.
uniform float uAspect, uTime, uFlow;
uniform vec4 uBox[4];   // centre x, centre y, width, height
uniform vec2 uLife[4];  // formed 0..1, gone 0..1
uniform sampler2D tA, tB, tC, tD, tFluid;
varying vec2 vUv;

vec4 pick(int i, vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  if (i == 0) return texture2D(tA, uv);
  if (i == 1) return texture2D(tB, uv);
  if (i == 2) return texture2D(tC, uv);
  return texture2D(tD, uv);
}
float eye(vec2 p, vec2 c, float r) { return exp(-dot(p - c, p - c) / (r * r)); }

void main() {
  vec4 fl = texture2D(tFluid, vUv);
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
  float t = uTime;
  vec2 q = p * 1.7 - fl.xy * uFlow * 3.0;
  vec2 w = vec2(fbm(q + vec2(0.0, -t * 0.05)), fbm(q + vec2(5.2, 1.3 - t * 0.035)));
  float f = fbm(q + w * 2.3 + vec2(0.0, -t * 0.03));
  vec3 c = mix(vec3(0.018, 0.02, 0.03), vec3(0.205, 0.195, 0.255), smoothstep(0.30, 0.85, f));
  c = mix(c, vec3(0.46, 0.44, 0.53), smoothstep(0.55, 0.92, f) * 0.55);
  // Filaments: the edges where one current folds over another
  float fold = abs(fract(f * 5.0 + w.x * 1.5) - 0.5);
  c = mix(c, vec3(0.60, 0.58, 0.68), smoothstep(0.05, 0.0, fold) * smoothstep(0.40, 0.75, f) * 0.32);
  c = mix(c, vec3(0.0), smoothstep(0.10, 0.0, abs(fold - 0.16)) * smoothstep(0.35, 0.70, f) * 0.45);
  c *= 1.0 - 0.45 * dot(p, p);

  for (int i = 0; i < 4; i++) {
    vec2 life = uLife[i];
    if (life.x <= 0.0 || life.y >= 1.0) continue;
    vec4 b = uBox[i];
    vec2 swirl = (w - 0.5) * vec2(0.55, 0.9);
    float loose = (1.0 - life.x) * (1.0 - life.x) * 0.55 + life.y * life.y * 0.9;
    vec2 uv = (p - b.xy - swirl * loose - fl.xy * uFlow * 0.9 + vec2(0.0, -life.y * life.y * 0.10)) / b.zw + 0.5;
    vec4 o = pick(i, uv);
    float n = fbm(uv * vec2(3.2, 3.2 * b.w / b.z) + float(i) * 9.0 + w * 0.7);
    float r = length((uv - vec2(0.5, 0.62)) * vec2(1.0, 0.8));
    float birth = life.x * 1.9 - n * 0.75 - r * 0.85;
    float death = life.y * 1.75 - n * 1.05 - (0.55 - r) * 0.35;
    float m = smoothstep(0.0, 0.07, birth) * (1.0 - smoothstep(0.0, 0.07, death));
    float rim = max(1.0 - smoothstep(0.0, 0.22, birth), smoothstep(-0.20, 0.0, death));
    o.rgb = mix(o.rgb, vec3(0.01, 0.01, 0.018), clamp(rim, 0.0, 1.0) * 0.93);
    if (i == 1) o.rgb *= mix(vec3(0.30, 0.31, 0.40), vec3(0.93, 0.95, 1.0), smoothstep(1.15, 0.25, uv.x + (1.0 - uv.y) * 0.4));
    if (i > 1) {
      o.rgb *= 1.08;
      o.a *= smoothstep(0.0, 0.16, 1.0 - uv.x - n * 0.34) * smoothstep(0.0, 0.14, uv.x - n * 0.10 + 0.04) * smoothstep(0.0, 0.2, uv.y - n * 0.25);
    }
    c = mix(c, o.rgb, o.a * m);

    // Eyes open before the faces arrive
    if (i > 1) {
      float on = smoothstep(0.02, 0.22, life.x) * (1.0 - smoothstep(0.25, 0.9, life.y)) * (0.86 + 0.14 * sin(t * 2.3 + float(i)));
      float k = b.z / b.w;
      vec2 e = vec2(uv.x * k, uv.y);
      vec3 hue = i == 2 ? vec3(0.10, 0.92, 0.90) : vec3(1.0, 0.16, 0.08);
      vec2 l = i == 2 ? vec2(0.645, 0.806) : vec2(0.836, 0.853), g = i == 2 ? vec2(0.762, 0.806) : vec2(0.938, 0.853);
      float s = eye(e, vec2(l.x * k, l.y), 0.020) + eye(e, vec2(g.x * k, g.y), i == 2 ? 0.020 : 0.012);
      float halo = eye(e, vec2(l.x * k, l.y), 0.075) + eye(e, vec2(g.x * k, g.y), 0.075);
      c += hue * (s * 0.34 + halo * 0.15) * on;
    }
  }

  // A few bubbles, carried by the same current
  for (int i = 0; i < 2; i++) {
    float s = 3.2 + float(i) * 4.5;
    vec2 g = p * s + vec2(w.x * 2.6, -t * (0.16 + float(i) * 0.12));
    vec2 id = floor(g);
    float h = hash(id + float(i) * 31.0);
    vec2 e = fract(g) - 0.5 - (vec2(hash(id + 3.0), hash(id + 7.0)) - 0.5) * 0.5;
    float d = length(e), r = 0.03 + 0.09 * hash(id + 11.0);
    float bub = step(0.86, h);
    c = mix(c, vec3(0.62, 0.62, 0.72), bub * smoothstep(0.016, 0.0, abs(d - r * 0.5)) * 0.5);
  }
  gl_FragColor = vec4(c, 1.0);
}
