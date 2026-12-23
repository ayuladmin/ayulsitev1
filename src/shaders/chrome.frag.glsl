//#include common
//#include metal
uniform highp sampler3D uNoise;
uniform sampler2D uFigureLight;  // the light on the front of him, painted for the resting view
uniform vec3 uRestEye;           // where that view is seen from
uniform float uTime, uFlow, uPulse, uP;
varying vec3 vRest, vWorld, vNormalW, vNormalR;
varying float vAo, vPainted;

vec4 grain(vec3 p) { vec4 t = texture(uNoise, p); return vec4((t.rgb - 0.5) * 2.0, (t.a - 0.5) * 2.0); }

// Satin silver: the land through a wide, soft lobe, and two long lights that draw the body.
vec3 satin(vec3 N, vec3 V, vec3 r, float ao) {
  float nv = clamp(dot(N, V), 1e-3, 1.0);
  vec3 R = reflect(-V, N);
  float e = asin(clamp(R.y, -1.0, 1.0)), a = atan(R.x, R.z);
  vec3 land = texture(uEnvSoft, normalize(R * vec3(1.0, 0.85, 1.0))).rgb;
  land = mix(vec3(luma(land)), land, mix(0.75, 0.40, smoothstep(0.0, 0.5, R.y)));
  land *= mix(vec3(1.13, 0.985, 0.85), vec3(1.03, 1.0, 0.955), smoothstep(-0.25, 0.55, R.y));
  land = max(land, vec3(0.34, 0.290, 0.245) * smoothstep(-1.9, -0.3, e));
  float open = sat(1.25 * ao - 0.12), head = smoothstep(1.50, 1.60, r.y);
  vec3 c = land * 0.60 * mix(0.30, 1.0, ao);
  // the lights stand close, so each favours its own side of him
  float high = smoothstep(-0.95, -0.05, e) * (1.0 - smoothstep(0.45, 1.10, e));
  float side = smoothstep(-0.10, 0.10, r.x);
  float left = (bell(a + mix(0.74, 0.54, head), mix(0.30, 0.34, head)) + 0.14 * bell(a + 0.80, 0.60)) * mix(1.0, 0.42, side * (1.0 - head));
  float right = (0.80 * bell(a - mix(0.76, 0.50, head), mix(0.24, 0.19, head)) + 0.10 * bell(a - 0.85, 0.50)) * mix(0.42, 1.0, max(head, side));
  c += (vec3(1.0, 0.925, 0.85) * left + vec3(0.945, 0.965, 1.0) * right) * 0.62 * high * open;
  // the edges turn away into the darker land, then catch a last thin light
  float edge = pow(1.0 - nv, 3.0);
  c *= 1.0 - 0.45 * smoothstep(0.35, 0.9, 1.0 - nv) * (1.0 - smoothstep(0.88, 1.0, 1.0 - nv));
  vec3 L = normalize(SUN_DIR), H = normalize(L + V);
  float nl = sat(dot(N, L)), nh = sat(dot(N, H));
  c += vec3(1.0, 0.70, 0.46) * (0.45 * pow(nh, 22.0) * nl + 0.35 * edge * nl) * open;
  c += vec3(0.62, 0.78, 1.0) * 0.22 * edge * sat(N.x * 0.8 + 0.3 * N.y) * open;
  return c * uEnvLift;
}

void main() {
  if (uP < 0.02) discard;                       // drawn only to warm the pipeline
  vec3 r = vRest, V = normalize(cameraPosition - vWorld);
  // liquid chrome while the clothes are leaving, satin silver once he stands free
  float calm = smoothstep(0.56, 0.92, uP);

  vec3 q = r * vec3(1.9, 0.50, 1.9) + vec3(0.13, -uTime * 0.016, uTime * 0.012);
  vec4 a = grain(q);
  vec4 b = grain(r * vec3(4.2, 1.15, 4.2) + a.rgb * 0.13 + vec3(uTime * 0.010, -uTime * 0.022, 0.0));
  vec3 bend = a.rgb * vec3(1.0, 0.45, 1.0) * mix(0.07, 0.22, uFlow) + b.rgb * vec3(1.0, 0.4, 1.0) * mix(0.022, 0.11, uFlow);
  bend *= mix(1.0, 0.10, calm);
  bend -= vNormalR * dot(bend, vNormalR);
  vec3 still = normalize(vNormalW), N = normalize(still + bend);
  float ao = sat(vAo), nv = sat(dot(N, V));

  vec3 col = vec3(0.0);
  if (calm < 1.0) col = metal(N, V, vec3(0.945, 0.95, 0.965), 0.085 + 0.04 * uFlow, mix(1.0, ao, 0.38));
  if (calm > 0.0) {
    vec3 live = satin(N, V, r, ao);
    // How the live light differs between the resting view and this one is laid over the painted
    // light, so its highlights still travel with the camera and with his breath.
    float was = luma(satin(still, normalize(uRestEye - vWorld), r, ao));
    vec3 painted = unshoulder(texture(uFigureLight, vec2((r.x + 0.30) / 0.60, r.y / 1.82)).rgb) * uEnvLift;
    painted *= clamp((luma(live) + 0.10) / (was + 0.10), 0.55, 1.7);
    // surfaces that turn away are lit live, except in the folds and between arm and chest, where it is dark
    float s = abs(r.x), gap = smoothstep(0.100, 0.125, s) * (1.0 - smoothstep(0.180, 0.205, s)) * smoothstep(0.98, 1.05, r.y) * (1.0 - smoothstep(1.40, 1.45, r.y));
    float front = vPainted * max(max(smoothstep(0.02, 0.34, vNormalR.z), gap), 1.0 - smoothstep(0.30, 0.62, ao));
    col = mix(col, mix(live, painted, front), calm);
  }

  // a breath of cobalt on the far edge, nearly gone when he is awake
  float rim = pow(1.0 - nv, 2.6) * smoothstep(-0.25, 0.6, N.x);
  col = mix(col, (0.2 + luma(col)) * vec3(0.09, 0.31, 1.15), sat(rim * mix(0.36, 0.05, calm)));

  float band = bell(r.y + 0.10 * r.x + 0.05 * a.a - mix(-0.3, 2.2, uPulse), 0.11) * step(0.001, uPulse) * step(uPulse, 0.999);
  float lit = band * (0.16 + 0.84 * pow(1.0 - nv, 1.3)) * ao;
  col = mix(col, (0.30 + 1.1 * luma(col)) * vec3(0.16, 0.37, 1.25), sat(lit * 0.85));

  gl_FragColor = vec4(min(col, 24.0), 1.0);
}
