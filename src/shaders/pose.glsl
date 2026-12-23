// The figure is one still sculpture; everything that makes it alive happens here.
uniform vec4 uPose;      // head pitch, slump, breath, shoulders
uniform float uTime;

vec3 pitch(vec3 p, vec3 o, float a) {
  float c = cos(a), s = sin(a); p -= o;
  return o + vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}
float headWeight(vec3 r) {
  float column = 1.0 - smoothstep(0.105, 0.135, length(vec2(r.x, (r.z - 0.015) * 0.85)));
  return max(smoothstep(1.500, 1.575, r.y) * column, smoothstep(1.565, 1.600, r.y));
}
vec3 posed(vec3 p) {
  vec3 r = p;
  float chest = bell(r.y - 1.295, 0.16) * smoothstep(-0.05, 0.10, r.z) * (1.0 - smoothstep(0.11, 0.195, abs(r.x)));
  float side = sign(r.x) * smoothstep(0.02, 0.18, abs(r.x));
  float girdle = smoothstep(1.10, 1.40, r.y) * (1.0 - smoothstep(1.46, 1.55, r.y)) * smoothstep(0.06, 0.20, abs(r.x));
  p.z += chest * uPose.z * 0.0085;
  p.x += side * bell(r.y - 1.22, 0.20) * uPose.z * 0.0022;
  p.y += girdle * (uPose.w * 0.0052 * (1.0 + 0.22 * sign(r.x)) - uPose.y * 0.055);
  p.x -= sign(r.x) * girdle * uPose.y * 0.045;
  p = pitch(p, vec3(0.0, 1.03, -0.01), uPose.y * smoothstep(0.97, 1.47, r.y));
  p = pitch(p, vec3(0.0, 1.543, -0.012), uPose.x * headWeight(r));
  // weight settling from one side to the other, never enough to notice
  p.x += 0.0016 * sin(uTime * 0.31) * smoothstep(0.1, 1.5, r.y);
  return p;
}
vec3 posedNormal(vec3 r, vec3 n) {
  float a = uPose.y * smoothstep(0.97, 1.47, r.y) + uPose.x * headWeight(r);
  return pitch(n, vec3(0.0), a);
}
vec3 spin(vec3 v, vec3 k, float a) { float c = cos(a); return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c); }
