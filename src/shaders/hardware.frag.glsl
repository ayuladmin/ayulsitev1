//#include common
//#include metal
uniform float uPxM, uArtifact, uTime, uTremor, uSweep;
varying vec2 vQ, vHalf;
varying float vKind;
varying vec3 vWorld;
void main() {
  float px = 1.0 / uPxM;
  vec3 V = normalize(cameraPosition - vWorld);
  float a; vec3 N;
  if (vKind > 0.5 && vKind < 1.5) {
    float r = length(vQ) / vHalf.x;
    a = 1.0 - smoothstep(1.0 - px / vHalf.x, 1.0 + px / vHalf.x, r);
    vec2 e = vQ / vHalf.x; float k = min(dot(e, e), 0.995);
    N = normalize(vec3(e, sqrt(1.0 - k)));
  } else {
    float u = vQ.x / vHalf.x;
    a = 1.0 - smoothstep(1.0 - px / vHalf.x, 1.0 + px / vHalf.x, abs(u));
    a *= 1.0 - smoothstep(vHalf.y - px, vHalf.y + px, abs(vQ.y));
    u = clamp(u, -0.98, 0.98);
    N = normalize(vec3(u, vKind > 1.5 ? vQ.y / vHalf.y * 0.35 : 0.0, sqrt(1.0 - u * u)));
  }
  vec3 col = metal(N, V, vec3(0.88, 0.88, 0.89), 0.10, 1.0);
  col *= mix(0.62, 1.0, sat(N.z));
  col += vec3(1.0, 0.86, 0.72) * bell(vWorld.y - uSweep, 0.09) * 0.55 * bell(N.x + 0.35, 0.3);
  a *= smoothstep(0.0, 0.5, uArtifact);
  gl_FragColor = vec4(col * a, a);
}
