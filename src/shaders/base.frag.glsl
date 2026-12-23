//#include common
//#include metal
uniform float uArtifact, uTime, uTremor, uAwake;
uniform vec3 uBase;              // half width, height, half depth
varying vec3 vWorld, vNormalW;
void main() {
  vec3 V = normalize(cameraPosition - vWorld), N = normalize(vNormalW);
  // brushed along its length
  float b = vnoise(vec2(vWorld.x * 9.0, (vWorld.z + vWorld.y) * 900.0)) - 0.5;
  float c = vnoise(vec2(vWorld.x * 2.5, (vWorld.z + vWorld.y) * 260.0)) - 0.5;
  N = normalize(N + vec3(0.0, abs(N.z), abs(N.y)) * (b * 0.045 + c * 0.02));
  float up = smoothstep(0.5, 0.9, vNormalW.y);
  float ax = abs(vWorld.x) / uBase.x;
  float ao = mix(1.0, 0.42 + 0.58 * smoothstep(0.10, 0.30, length(vec2(vWorld.x * 0.8, vWorld.z * 1.5))), up);
  vec3 col = metal(N, V, vec3(0.80, 0.795, 0.79) * (1.0 + 0.07 * b), 0.34, ao);
  // light sliding along the grain
  float grainy = 0.75 + 0.5 * vnoise(vec2(vWorld.x * 3.0, (vWorld.z + vWorld.y) * 520.0));
  col += (vec3(1.0, 0.80, 0.62) * bell(vWorld.x + 0.30, 0.15) * 0.20 + vec3(0.72, 0.82, 1.0) * bell(vWorld.x - 0.36, 0.10) * 0.10) * grainy;
  // glass and figure standing on it, seen in the brushed face
  col = mix(col, vec3(0.335, 0.262, 0.215) * mix(1.25, 0.82, smoothstep(-0.5, 0.5, vWorld.x)), up * 0.60);
  // its face looks down the slope, into the shaded sand
  col = mix(col, col * 0.27 + vec3(0.112, 0.064, 0.044) * (1.2 - 0.55 * smoothstep(-0.5, 0.6, vWorld.x)) * (0.86 + 0.28 * grainy), (1.0 - up) * smoothstep(0.75, 1.0, vNormalW.z));
  float bevel = smoothstep(0.25, 0.55, vNormalW.y) * (1.0 - smoothstep(0.75, 0.98, vNormalW.y)) * step(0.2, vNormalW.z);
  col += mix(vec3(1.0, 0.72, 0.5), vec3(0.8, 0.86, 0.95), smoothstep(-0.4, 0.4, vWorld.x)) * bevel * 0.80;
  // wind has drawn a little sand up against it
  float drift = 0.006 * vnoise(vec2(vWorld.x * 3.1, 1.0)) + 0.002 * vnoise(vec2(vWorld.x * 19.0, 4.0)) + 0.007 * smoothstep(0.62, 1.0, ax);
  float lip = vWorld.y + uBase.y - drift;
  vec3 grit = mix(vec3(0.225, 0.100, 0.048), vec3(0.075, 0.034, 0.019), smoothstep(-0.45, 0.45, vWorld.x));
  col *= mix(1.0, 0.62, (1.0 - up) * (1.0 - smoothstep(0.0, 0.016, lip)));
  col = mix(col, grit, (1.0 - smoothstep(-0.002, 0.004, lip)) * (1.0 - up));
  float a = smoothstep(0.05, 0.6, uArtifact);
  gl_FragColor = vec4(col, a);
}
