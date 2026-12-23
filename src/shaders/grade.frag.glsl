//#include common
uniform sampler2D uTex, uBloomA, uBloomB;
uniform vec2 uOut;
uniform float uTime, uLight, uBloom, uGrain;
varying vec2 vUv;
float white(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  return float(v.x) * (1.0 / 4294967295.0);
}
void main() {
  vec3 c = textureLod(uTex, vUv, 0.0).rgb;
  c += (textureLod(uBloomA, vUv, 0.0).rgb * 0.55 + textureLod(uBloomB, vUv, 0.0).rgb * 0.45) * uBloom;
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.19 * smoothstep(0.36, 0.96, length(q * vec2(1.0, 0.92)) * 1.28);
  c = shoulder(c);
  // a gentle print curve: warm toe, neutral shoulder
  float l = luma(c);
  c = mix(c, c * vec3(1.035, 0.995, 0.955), (1.0 - smoothstep(0.02, 0.35, l)) * 0.7);
  c = mix(vec3(l), c, 1.035);
  vec3 s = pow(max(c, 0.0), vec3(1.0 / 2.2));
  vec2 pix = floor(vUv * uOut);
  uint t = uint(uTime * 24.0);
  float n = white(uvec3(uvec2(pix), t)) + white(uvec3(uvec2(pix), t + 7919u)) - 1.0;
  s += n * uGrain * mix(1.0, 0.45, smoothstep(0.2, 0.9, l));
  gl_FragColor = vec4(s, 1.0);
}
