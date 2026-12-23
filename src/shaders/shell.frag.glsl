//#include common
//#include metal
uniform highp sampler3D uNoise;  // rgb gradient, a value
uniform sampler2D uCrack;
uniform vec4 uCrackBox;          // x0, x1, y0, y1
uniform vec4 uFracture;          // front of the cracking, brightness, glint position, widening
uniform vec3 uTouch;             // pointer on the surface: x, y, presence
uniform float uRipple, uTime, uTremor, uIsRim, uArtifact, uPxM;
varying vec3 vRest, vWorld, vNormalW, vNormalR;
varying vec4 vData;
varying vec3 vState;
varying float vSeed;

vec4 grain(vec3 p) { vec4 t = texture(uNoise, p); return vec4((t.rgb - 0.5) * 2.0, (t.a - 0.5) * 2.0); }
// folds: broad and soft between, sharp where the sheet turns back on itself
vec3 crease(vec3 p) { vec4 t = grain(p); return -t.rgb * t.a / sqrt(t.a * t.a + 0.012); }
float line(float d, float w) { float f = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - f * 0.5, w + f, abs(d)); }

void main() {
  vec3 r = vRest, V = normalize(cameraPosition - vWorld), N = normalize(vNormalW);
  if (!gl_FrontFacing) N = -N;
  // outline pixels are sampled a little outside their triangle, where these run past their range
  float bd = max(vData.y, 0.0) * 0.05, order = vData.z, ao = sat(vData.x);
  vec4 g1 = grain(r * vec3(3.1, 2.3, 3.1)), g2 = grain(r * vec3(9.0, 7.0, 9.0) + 0.37), g3 = grain(r * vec3(38.0, 9.0, 38.0) + 0.71);

  float crackLod = max(0.0, log2(842.0 / uPxM));
  float bdw = max(fwidth(bd), 1e-4);

  // ---- which part of the garment is this
  float mask = smoothstep(1.560, 1.580, r.y);
  float brow = 1.672 + 0.016 * sin(r.x * 34.0 + 0.6) + 0.10 * r.x;
  float crown = mask * smoothstep(brow - 0.004, brow + 0.004, r.y);
  float hand = (1.0 - smoothstep(0.922, 0.930, r.y)) * smoothstep(0.172, 0.186, abs(r.x)) * smoothstep(0.58, 0.63, r.y);
  float band = smoothstep(0.908, 0.914, r.y) * (1.0 - smoothstep(0.946, 0.952, r.y)) * smoothstep(0.172, 0.186, abs(r.x));
  float boot = 1.0 - smoothstep(0.209, 0.219, r.y);
  float jacket = smoothstep(0.960, 0.966, r.y) * (1.0 - mask) * (1.0 - hand);
  float cloth = (1.0 - mask) * (1.0 - hand) * (1.0 - boot) * (1.0 - band);

  // ---- folds: the sheet metal of the garment is soft and keeps its creases
  float sleeve = smoothstep(0.158, 0.200, abs(r.x)) * jacket;
  vec3 bend = g1.rgb * 0.085 + g2.rgb * 0.022;
  vec3 cuffFold = crease(vec3(r.x * 3.4, r.y * 7.5 + r.x * 5.0 * sign(r.x), r.z * 3.0));
  bend += cuffFold * vec3(0.45, 1.0, 0.3) * 0.30 * sleeve * (1.0 - smoothstep(1.02, 1.36, r.y));
  float knee = bell(r.y - 0.53, 0.13) + 1.25 * bell(r.y - 0.28, 0.08) + 0.4 * bell(r.y - 0.84, 0.09);
  vec3 legFold = crease(vec3(r.x * 3.0 + r.y * 1.8, r.y * 4.6 - abs(r.x) * 5.0, r.z * 3.0) + 0.2);
  bend += legFold * vec3(0.6, 1.0, 0.5) * 0.24 * (1.0 - jacket) * cloth * sat(knee + 0.25);
  vec3 hemFold = crease(vec3(r.x * 4.2, r.y * 2.6 - abs(r.x) * 3.5, r.z * 3.5) + 0.55);
  bend += hemFold * 0.17 * jacket * (1.0 - sleeve) * bell(r.y - 1.05, 0.13);
  bend *= cloth;
  bend += g3.rgb * (0.010 + 0.008 * cloth);
  // a slow liquid swell under the surface, and the tremor when it is touched
  bend += grain(r * vec3(2.2, 1.6, 2.2) + vec3(0.0, -uTime * 0.012, uTime * 0.009)).rgb * 0.045;
  bend += vec3(0.0, 1.0, 0.0) * sin(r.y * 260.0 - uTime * 70.0) * 0.05 * uTremor;
  if (uRipple >= 0.0) {
    float at = (r.x + 0.34) - uRipple * 0.86 + 0.10 * (r.y - 1.35);
    bend.x += at / 0.05 * bell(at, 0.06) * 0.34 * bell(r.y - 1.33, 0.14) * sin(uRipple * PI);
  }

  // ---- tailoring
  float front = smoothstep(0.2, 0.5, vNormalR.z) * jacket;
  float seams = 0.0; vec3 ridge = vec3(0.0);
  #define SEAM(d, w, k, dir) { float e = (d); seams = max(seams, line(e, w) * (k)); ridge += (dir) * sign(e) * bell(e, 0.0042) * 0.34 * (k); }
  float torso = front * (1.0 - sleeve);
  SEAM(abs(r.x - 0.002) - 0.0155, 0.0011, torso * step(r.y, 1.468), vec3(sign(r.x), 0.0, 0.0))
  SEAM(r.y - 1.372 + 0.55 * r.x * r.x, 0.0009, torso * step(0.018, abs(r.x)), vec3(0.0, 1.0, 0.0))
  SEAM(r.y - 0.994, 0.0010, jacket * (1.0 - sleeve), vec3(0.0, 1.0, 0.0))
  float pocket = abs(r.x) - 0.097 - (r.y - 1.05) * 0.32;
  SEAM(pocket, 0.0012, torso * smoothstep(1.006, 1.012, r.y) * (1.0 - smoothstep(1.112, 1.118, r.y)), vec3(sign(r.x), 0.0, 0.0))
  SEAM(r.y - 0.968, 0.0011, sleeve, vec3(0.0, 1.0, 0.0))
  SEAM(r.y - 0.920, 0.0010, smoothstep(0.168, 0.186, abs(r.x)) * (1.0 - mask), vec3(0.0, 1.0, 0.0))
  bend += ridge;

  vec3 T = bend - vNormalR * dot(bend, vNormalR);
  // carry the detail into world space along the surface
  N = normalize(N + T * (gl_FrontFacing ? 1.0 : -1.0));

  // ---- weathered silver
  float worn = smoothstep(-0.25, 0.75, g2.a * 0.6 + g1.a * 0.7);
  float scratch = smoothstep(0.52, 0.86, abs(g3.a)) * smoothstep(0.1, 0.6, g2.a + 0.25);
  float rough = mix(0.34, 0.27, jacket) + 0.09 * worn + 0.07 * scratch;
  rough = mix(rough, 0.30 + 0.05 * worn, mask * (1.0 - crown));
  rough = mix(rough, 0.055, crown);
  rough = mix(rough, 0.115 + 0.05 * worn, max(hand, band));
  rough = mix(rough, 0.19 + 0.08 * worn, boot);
  vec3 F0 = mix(vec3(0.74, 0.735, 0.73), vec3(0.60, 0.585, 0.57), worn * 0.55 + scratch * 0.2);
  F0 = mix(F0, vec3(0.42, 0.405, 0.40), mask * (1.0 - crown));
  F0 = mix(F0, vec3(0.90, 0.905, 0.91), max(crown, max(hand, band) * 0.8));

  ao = mix(1.0, ao, 0.92);
  vec3 col = metal(N, V, F0, rough, ao);
  // satin cloth gives back less than the polished parts, and carries the warmth of the ground
  float polished = max(crown, max(hand, boot) * 0.45);
  col *= mix(vec3(0.555, 0.520, 0.485), vec3(0.86), polished);
  col *= mix(0.74, 1.0, smoothstep(0.03, 0.42, luma(col)));
  col *= mix(vec3(1.0), vec3(1.42, 1.17, 0.99), boot);            // closest to the sunlit sand
  col *= 1.0 - 0.72 * seams;
  // thin oxidation and dust that has settled on the upper faces
  float dust = smoothstep(0.25, 0.95, N.y) * (0.35 + 0.65 * worn) * (1.0 - crown);
  col = mix(col, vec3(0.30, 0.215, 0.15) * (0.35 + 0.65 * ao), dust * 0.16);

  // ---- the cobalt fracture, from the shoulder down into the chest
  vec2 cu = (r.xy - uCrackBox.xz) / (uCrackBox.yw - uCrackBox.xz);
  if (vNormalR.z > -0.1 && cu.x > 0.0 && cu.x < 1.0 && cu.y > 0.0 && cu.y < 1.0 && uIsRim < 0.5) {
    vec4 k = textureLod(uCrack, cu, crackLod);
    float d = (k.r - 0.25) * 0.044 - 0.0011 - uFracture.w * 0.0009, along = k.g;
    d += k.b * 0.0026 * (1.0 - sat(uFracture.w * 1.1));             // the finer branches only open once it is touched
    float aa = max(0.8 / uPxM, 2e-4);
    float cut = 1.0 - smoothstep(-aa, aa, d - 0.0004), core = 1.0 - smoothstep(-0.0016 - aa, -0.0004 + aa, d);
    float glint = uFracture.z >= 0.0 ? bell(along - uFracture.z, 0.085) : 0.0;
    float live = uFracture.y * smoothstep(0.7, 1.0, uArtifact) * (0.72 + 0.28 * sin(uTime * 0.9 + along * 7.0));
    float halo = exp(-max(d, 0.0) / 0.0075);
    col = mix(col, vec3(0.003, 0.008, 0.055), cut * 0.96);
    vec3 deep = vec3(0.016, 0.105, 1.0);
    col += deep * core * (1.5 * live + 3.6 * glint) + vec3(0.45, 0.66, 1.0) * core * glint * 1.0;
    col += COBALT * halo * (0.075 * live + 0.34 * glint) * (0.4 + 0.6 * ao);
    float lip = bell(d - 0.0016, 0.0011) * (1.0 - cut);
    col += vec3(0.75, 0.82, 0.95) * lip * 0.16;
  }

  // ---- the shell giving way
  float passed = smoothstep(order - 0.02, order + 0.07, uFracture.x);
  float wide = mix(0.0004, 0.0019, passed) * (0.7 + 0.6 * vSeed);
  if (passed > 0.0 && uIsRim < 0.5) {
    float e = bdw;
    float gap = passed * (1.0 - smoothstep(wide - e * 0.5, wide + e, bd));
    float fresh = bell(uFracture.x - order - 0.05, 0.11);
    float edge = passed * bell(bd - wide - 0.0022, 0.0018);
    col += vec3(0.80, 0.86, 0.95) * edge * 0.18;
    col = mix(col, vec3(0.006, 0.008, 0.016) + COBALT * (0.95 * fresh + 0.06), gap);
    col += COBALT * exp(-bd / 0.006) * fresh * 0.15 * (1.0 - hand);
  }
  // hairlines too fine to read as cracks yet
  col *= 1.0 - 0.16 * (1.0 - passed) * (1.0 - smoothstep(0.0, 0.0011, bd)) * smoothstep(0.1, 0.5, g1.a + 0.2) * (1.0 - uIsRim);

  if (uIsRim > 0.5) {
    col = metal(N, V, vec3(0.80), 0.16, 0.85) * 0.85 + COBALT * 0.10 * (1.0 - sat(vData.w));
  }
  if (!gl_FrontFacing) col = metal(N, V, vec3(0.86, 0.87, 0.89), 0.12, 0.8) * 0.7;

  float alpha = smoothstep(0.38, 0.85, uArtifact);
  if (alpha < 0.02) discard;
  if (vState.y > 0.0) {
    // edges run like solder, then the rest follows
    float e = bd + (g2.a * 0.5 + 0.5) * 0.012 - vState.y * 0.066;
    float w = bdw;
    alpha *= smoothstep(-w, w, e);
    float melt = bell(e - 0.002, 0.0045) * smoothstep(0.0, 0.15, vState.y);
    vec3 hot = metal(normalize(N + g2.rgb * 0.5), V, vec3(0.93, 0.935, 0.95), 0.05, ao);
    col = mix(col, hot + COBALT * 0.10, sat(melt + vState.y * 0.5));
    if (uIsRim > 0.5) alpha = 1.0 - smoothstep(0.0, 0.12, vState.y);
    if (alpha < 0.02) discard;
  }
  if (uIsRim > 0.5 && vState.x < 0.012) discard;
  gl_FragColor = vec4(min(col, 24.0), alpha);
}
