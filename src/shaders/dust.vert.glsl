attribute vec4 aSeed;
attribute float aKind;           // 0 air, 1 metal leaving the body
uniform float uTime, uPxM, uAspect, uP, uLight, uDpr;
uniform vec4 uBounds;            // visible world rectangle at the sculpture
uniform float uLift;
varying float vAlpha, vKind, vSoft;
varying vec3 vTint;
float h(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
void main() {
  vec3 p; float size;
  vKind = aKind;
  if (aKind < 0.5) {
    float depth = aSeed.z;
    float speed = mix(0.012, 0.05, depth);
    float x = fract(aSeed.x + uTime * speed * 0.55 + 0.02 * sin(uTime * 0.3 + aSeed.w * 20.0));
    float y = fract(aSeed.y + 0.018 * sin(uTime * 0.23 + aSeed.w * 40.0) + uTime * speed * 0.03);
    y = pow(y, 1.35);
    p = vec3(mix(uBounds.x, uBounds.y, x), mix(uBounds.z, uBounds.w, y), mix(-0.6, 1.4, depth));
    float big = step(0.93, aSeed.w);
    size = mix(mix(0.0022, 0.0060, depth * aSeed.w), 0.030, big);
    float fade = smoothstep(0.0, 0.08, x) * (1.0 - smoothstep(0.92, 1.0, x));
    vAlpha = mix(mix(0.16, 0.55, aSeed.x), 0.055, big) * fade * uLight * (1.0 - 0.65 * y);
    vTint = mix(vec3(1.0, 0.70, 0.44), vec3(0.80, 0.82, 0.88), x);
    vSoft = big;
  } else {
    float side = aSeed.x * 6.2831;
    vec3 from = vec3(sin(side) * 0.17, mix(0.25, 1.70, aSeed.y), cos(side) * 0.10);
    vec3 dir = normalize(vec3(sin(side), 0.35 * (aSeed.z - 0.4), cos(side) * 0.8));
    float t0 = 0.56 + 0.28 * aSeed.z;
    float k = clamp((uP - t0) / 0.32, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - k, 2.4);
    p = from + dir * e * mix(0.10, 0.62, aSeed.w);
    p += 0.012 * vec3(sin(uTime * 0.5 + aSeed.w * 60.0), sin(uTime * 0.4 + aSeed.x * 60.0), 0.0) * e;
    p.y += uLift;
    size = mix(0.0022, 0.0058, aSeed.w * aSeed.w);
    vAlpha = smoothstep(0.0, 0.06, k) * mix(0.75, 0.30, e) * (0.65 + 0.35 * sin(uTime * 1.7 + aSeed.y * 50.0));
    vTint = mix(vec3(1.0, 0.86, 0.74), vec3(0.62, 0.74, 1.0), smoothstep(-0.2, 0.5, dir.x));
    vSoft = 0.0;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  float s = size * uPxM * 7.0 / gl_Position.w;
  gl_PointSize = max(s, 1.4);
  vAlpha *= min(1.0, s / 1.4);
  if (vAlpha < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
