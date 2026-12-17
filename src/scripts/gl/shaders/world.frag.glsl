// The lagoon city, seen twice: once in the air, once in the water.
// uRuinA/uShipA describe the sky side, uRuinB/uShipB the reflection, and the
// whole story lives in the two disagreeing.
uniform float uAspect, uTime, uHorizon, uZoom, uRuinA, uRuinB, uShipA, uShipB, uShipY, uTremor, uBirds, uDim, uChop;
uniform float uOps, uOpsY, uOpsW, uWord, uWordY, uSpan, uCanoe, uFlow, uCalm;
uniform sampler2D tFar, tMid, tNear, tFarR, tMidR, tNearR, tCloud, tCloudH, tShip, tOps, tWord, tCanoe, tFluid;
varying vec2 vUv;

vec4 strip(sampler2D t, float x, float h, float span) {
  vec2 uv = vec2(x / span + 0.5, (h + 0.004) / (span * 0.20833));
  if (uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return texture2D(t, uv);
}
vec4 card(sampler2D t, vec2 p, vec2 c, vec2 size) {
  vec2 uv = (p - c) / size + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return texture2D(t, uv);
}
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }

vec3 daySky(float x, float h) {
  vec3 c = mix(vec3(1.0, 0.885, 0.67), vec3(0.955, 0.735, 0.54), smoothstep(0.0, 0.26, h));
  c = mix(c, vec3(0.745, 0.615, 0.70), smoothstep(0.2, 0.56, h));
  c = mix(c, vec3(0.40, 0.515, 0.555), smoothstep(0.48, 1.05, h));
  float s = length(vec2(x + 0.42, (h - 0.24)));
  c += vec3(0.30, 0.20, 0.08) * exp(-s * 5.0);
  return mix(c, vec3(1.0, 0.96, 0.84), smoothstep(0.066, 0.062, s));
}
vec3 inkSky(float x, float h) {
  float f = fbm(vec2(x * 1.6 + uTime * 0.012, h * 5.0));
  float g = mix(0.86, 0.22, smoothstep(0.0, 0.85, h + (f - 0.5) * 0.55));
  float tone = length(fract(mat2(0.707, -0.707, 0.707, 0.707) * vec2(x, h) * 120.0) - 0.5);
  g -= 0.10 * smoothstep(0.05, -0.05, tone - (1.0 - g) * 0.48);
  return vec3(g * 0.98, g * 0.985, g * 1.02);
}

vec3 land(float x, float h, float ruin, float ship, float ops) {
  // Ruin spreads out from the middle like ink through wet paper
  float n = fbm(vec2(x * 3.0, h * 3.0) + 7.0);
  float m = smoothstep(-0.03, 0.03, ruin * 1.75 - abs(x) * 0.45 - n * 0.9);
  float rim = ruin > 0.0 && ruin < 1.0 ? smoothstep(0.10, 0.0, abs(ruin * 1.75 - abs(x) * 0.45 - n * 0.9)) : 0.0;
  vec3 day = vec3(0.0), ink = vec3(0.0);
  float drift = uTime * 0.004;

  if (ruin < 1.0) {
    day = daySky(x, h);
    vec4 ch = card(tCloudH, vec2(x, h), vec2(0.62 - drift * 2.0, 0.60), vec2(0.92, 0.25));
    day = mix(day, ch.rgb * vec3(1.16, 1.06, 1.02), ch.a * 0.75);
    vec4 cl = card(tCloud, vec2(x, h), vec2(-0.55 + drift, 0.235), vec2(1.75, 0.417));
    day = mix(day, cl.rgb * vec3(1.18, 1.08, 1.0), cl.a * 0.92);
    cl = card(tCloud, vec2(-x, h), vec2(-0.95 - drift, 0.17), vec2(1.5, 0.357));
    day = mix(day, cl.rgb * vec3(1.16, 1.04, 0.98), cl.a * 0.85);
  }
  if (ruin > 0.0) ink = inkSky(x, h);
  vec3 c = mix(day, ink, m);

  if (ship > 0.0) {
    float w = uSpan * 0.40;
    vec2 q = vec2(x, h + sin(uTime * 0.5) * 0.004);
    vec4 s = card(tShip, q, vec2(0.0, uShipY), vec2(w, w * 0.643));
    c = mix(c, c * 0.55, ship * 0.55 * exp(-length((q - vec2(0.0, uShipY)) * vec2(1.0, 1.8)) * 2.6));
    c = mix(c, mix(s.rgb, s.rgb * vec3(0.50, 0.46, 0.55), 1.0 - m), s.a * ship);
  }
  if (ops > 0.0) {
    vec4 o = card(tOps, vec2(x, h), vec2(0.0, uOpsY), vec2(uOpsW, uOpsW * 0.4342));
    c = mix(c, o.rgb, o.a * ops * (1.0 - m));
  }
  if (ruin < 1.0) {
    vec3 d = over(over(over(c, strip(tFar, x * 0.97, h, uSpan)), strip(tMid, x, h, uSpan)), strip(tNear, x * 1.05, h, uSpan * 1.02));
    if (ruin > 0.0) ink = over(over(over(c, strip(tFarR, x * 0.97, h, uSpan)), strip(tMidR, x, h, uSpan)), strip(tNearR, x * 1.05, h, uSpan * 1.02));
    c = ruin > 0.0 ? mix(d, ink, m) : d;
  } else {
    c = over(over(over(c, strip(tFarR, x * 0.97, h, uSpan)), strip(tMidR, x, h, uSpan)), strip(tNearR, x * 1.05, h, uSpan * 1.02));
    // smoke
    float s = smoothstep(0.50, 0.85, fbm(vec2(x * 2.2 + uTime * 0.02, h * 2.6 - uTime * 0.05))) * smoothstep(0.75, 0.05, h);
    c = mix(c, vec3(0.10, 0.10, 0.12), s * 0.75);
  }
  c = mix(c, vec3(0.03, 0.03, 0.04), rim * 0.9);

  if (uBirds > 0.0 && uBirds < 1.0 && ruin < 1.0) {
    for (int i = 0; i < 11; i++) {
      float f = float(i);
      vec2 a = vec2(hash(vec2(f, 1.0)) - 0.5, hash(vec2(f, 2.0)) * 0.5);
      vec2 b = vec2(0.75 * uAspect - uBirds * (uAspect * 1.7 + 0.8) + a.x * 0.55, 0.36 + a.y * 0.5 + uBirds * 0.16);
      vec2 q = vec2(x, h) - b;
      if (abs(q.x) < 0.04 && abs(q.y) < 0.03) {
        float z = 0.013 + 0.009 * hash(vec2(f, 3.0)), w = sin(uTime * 9.0 + f * 2.1) * 0.55;
        float d = min(seg(vec2(abs(q.x), q.y), vec2(0.0), vec2(z * 0.5, z * 0.42 * w + z * 0.14)), seg(vec2(abs(q.x), q.y), vec2(z * 0.5, z * 0.42 * w + z * 0.14), vec2(z, z * 0.2 * w)));
        c = mix(c, vec3(0.08, 0.06, 0.07), smoothstep(0.0026, 0.0012, d));
      }
    }
  }
  return c;
}

void main() {
  vec4 fl = texture2D(tFluid, vUv);
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - uHorizon) / uZoom;
  float shake = uTremor * 0.0016 * sin(uTime * 47.0);
  float h = p.y + shake;
  vec3 c;

  if (h >= 0.0) {
    c = land(p.x, h, uRuinA, uShipA, uOps);
    c *= mix(vec3(1.0), vec3(0.60, 0.62, 0.78), uDim * (1.0 - uRuinA));
  } else {
    float d = -h;
    float z = 1.0 / (d * 5.0 + 0.16);
    vec2 w = vec2(p.x * z, z);
    float t = uTime;
    float a = fbm(vec2(w.x * 2.4 + t * 0.10, w.y * 7.0 + t * 0.55)) - 0.47;
    float b = noise(vec2(w.x * 7.0 - t * 0.35, w.y * 22.0 + t * 1.1)) - 0.5;
    vec2 k = vec2(a * 1.2 + b * 0.45, a * 0.7) * (0.006 + d * 0.075) * uChop;

    // Rings: the ground is shaking before anyone knows why
    float ring = 0.0;
    if (uTremor > 0.0) {
      for (int i = 0; i < 3; i++) {
        float f = float(i);
        vec2 o = vec2((f - 1.0) * 1.15 + 0.25, 0.62 + f * 0.42);
        float r = length((w - o) * vec2(1.0, 1.35));
        float s = sin(r * 30.0 - t * 8.0 + f * 2.0) * exp(-r * 1.25) * smoothstep(0.0, 0.1, r);
        k += normalize(w - o + 1e-4) * s * uTremor * 0.045 * (0.35 + d);
        ring = max(ring, smoothstep(0.42, 0.62, s) * min(uTremor, 1.0));
      }
    }
    k += fl.xy * uFlow * (0.15 + d);

    vec2 q = vec2(p.x + k.x, d * 0.97 + k.y);
    c = land(q.x, max(q.y, 0.0), uRuinB, uShipB, 0.0);
    vec3 deep = mix(vec3(0.17, 0.27, 0.30), vec3(0.07, 0.075, 0.095), uRuinB);
    c = mix(c, deep, 0.16 + 0.20 * smoothstep(0.0, 0.9, d));
    c *= mix(vec3(1.0), vec3(0.56, 0.60, 0.78), uDim * (1.0 - uRuinB));

    // Drawn glints: short brush strokes, not sparkle
    float g = noise(vec2(w.x * 5.0 + t * 0.12, w.y * 40.0 + t * 0.9)) * noise(vec2(w.x * 1.3 - t * 0.05, w.y * 11.0));
    c = mix(c, mix(vec3(1.0, 0.95, 0.82), vec3(0.85), uRuinB), smoothstep(0.50, 0.56, g + length(k) * 0.9) * 0.42 * (1.0 - uDim * 0.6));
    c = mix(c, vec3(0.10, 0.08, 0.09), smoothstep(0.62, 0.68, noise(vec2(w.x * 4.0 + 9.0 - t * 0.1, w.y * 34.0 + t * 0.7))) * 0.20);

    c = mix(c, mix(vec3(1.0, 0.96, 0.86), vec3(0.95), uRuinB), ring * 0.55);
    c = mix(c, vec3(0.985, 0.865, 0.665), uCalm * smoothstep(0.0, 0.16, d));

    if (uWord > 0.0) {
      vec2 u = p + k * 0.30;
      vec4 o = card(tWord, u, vec2(0.0, uWordY), vec2(uOpsW, uOpsW * 0.1507));
      float wet = smoothstep(0.66, 0.60, noise(vec2(w.x * 5.0 + t * 0.12, w.y * 40.0 + t * 0.9)));
      c = mix(c, o.rgb, o.a * uWord * (0.80 + 0.20 * wet));
    }
  }
  c = mix(c, vec3(0.07, 0.055, 0.06), smoothstep(0.0030, 0.0012, abs(h)) * 0.9);

  if (uCanoe > 0.0) {
    float s = uSpan * 0.085;
    vec2 at = vec2(-uAspect * 0.41 + uTime * 0.0022, -0.115 + sin(uTime * 1.1) * 0.0018);
    vec4 o = card(tCanoe, p, at + vec2(0.0, s * 0.20), vec2(s, s * 0.5));
    vec4 r = card(tCanoe, vec2(p.x + sin(p.y * 260.0 + uTime * 3.0) * 0.002, -p.y), vec2(at.x, -at.y + s * 0.10), vec2(s, s * 0.5));
    if (p.y < at.y - s * 0.02) c = mix(c, r.rgb * 0.62, r.a * 0.55 * uCanoe);
    c = mix(c, o.rgb, o.a * uCanoe);
  }
  gl_FragColor = vec4(c, 1.0);
}
