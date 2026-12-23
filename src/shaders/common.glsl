#define PI 3.14159265359
#define sat(x) clamp(x, 0.0, 1.0)

const vec3 COBALT = vec3(0.065, 0.209, 1.0);      // #487eff, linear
const vec3 SUN_TINT = vec3(1.0, 0.63, 0.34);

float hash11(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.0, w = 0.5;
  for (int i = 0; i < 4; i++) { a += w * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); w *= 0.5; }
  return a / 0.9375;
}
float bell(float x, float s) { return exp(-(x * x) / (s * s)); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Highlight shoulder used by the final grade. Plates are photographic already, so
// they are passed through the inverse on the way in and come out untouched.
const float KNEE = 0.70;
vec3 shoulder(vec3 c) {
  vec3 over = max(c - KNEE, 0.0);
  return min(c, KNEE) + (1.0 - KNEE) * (1.0 - exp(-over / (1.0 - KNEE)));
}
vec3 unshoulder(vec3 c) {
  vec3 over = clamp((c - KNEE) / (1.0 - KNEE), 0.0, 0.955);
  return min(c, KNEE) - (1.0 - KNEE) * log(1.0 - over);
}
