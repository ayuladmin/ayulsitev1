// Two overlapping copies of the water slide towards the shore and hand over to
// each other, so waves keep arriving without the coastline moving.
vec3 ocean(vec2 p, float w, float lod) {
  float depth = sat((p.y - uHorizon) / 0.20);
  vec2 dir = vec2(-0.0040, 0.0115) * (0.16 + depth) * w;
  float wob = vnoise(p * vec2(26.0, 60.0)) * 0.35;
  float a = fract(uTime / 7.5 + wob), b = fract(a + 0.5);
  vec3 A = plate(p - dir * (a - 0.5), lod);
  vec3 B = plate(p - dir * (b - 0.5), lod);
  vec3 c = mix(A, B, abs(a * 2.0 - 1.0));
  float chop = vnoise(vec2(p.x * 150.0 + uTime * 0.7, p.y * 620.0 - uTime * 1.3));
  float swell = sin((p.y + p.x * 0.25) * 170.0 / (0.4 + depth) - uTime * 0.8);
  c *= 1.0 + w * (0.06 * swell + 0.11 * (chop - 0.5));
  c += vec3(0.85, 0.92, 1.0) * pow(chop, 14.0) * w * (0.25 + 0.5 * depth) * sat(luma(c) * 3.0);
  c *= 1.0 + 0.27 * w * (1.0 - sat(luma(c) * 1.7));   // deep water keeps its colour
  return c;
}
