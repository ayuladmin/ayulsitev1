varying float vAlpha, vKind, vSoft;
varying vec3 vTint;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = mix(exp(-r * r * 3.2), (1.0 - smoothstep(0.62, 1.0, r)) * (0.75 + 0.35 * smoothstep(0.5, 0.95, r)), vSoft) * vAlpha;
  a *= (1.0 - smoothstep(0.9, 1.0, r));
  gl_FragColor = vec4(vTint * a * mix(0.85, 1.25, vKind), a * mix(0.35, 0.55, vKind));
}
