// Builds the light the metal sees: the same landscape wrapped around the figure,
// with a low sun, a bank of cloud and the dark line of the hills added in HDR.
uniform sampler2D uPlate;
uniform samplerCube uSharp;
uniform int uFace;
uniform int uSoft;
uniform float uHorizon;
varying vec2 vUv;

vec3 faceDir(int f, vec2 s) {
  if (f == 0) return vec3(1.0, -s.y, -s.x);
  if (f == 1) return vec3(-1.0, -s.y, s.x);
  if (f == 2) return vec3(s.x, 1.0, s.y);
  if (f == 3) return vec3(s.x, -1.0, -s.y);
  if (f == 4) return vec3(s.x, -s.y, 1.0);
  return vec3(-s.x, -s.y, -1.0);
}

vec3 radiance(vec3 d) {
  float el = asin(clamp(d.y, -1.0, 1.0)) / (PI * 0.5);
  float side = clamp(d.x / max(length(d.xz), 1e-4), -1.0, 1.0);
  float az = asin(side) / PI + 0.5;                    // 0 left .. 1 right, front and back alike
  float front = smoothstep(-0.30, 0.40, d.z);
  float v = el > 0.0 ? uHorizon * (1.0 - pow(el, 0.72)) : uHorizon + (0.985 - uHorizon) * pow(-el, 0.62);
  vec3 seen = unshoulder(textureLod(uPlate, vec2(mix(0.03, 0.97, az), 1.0 - v), el > 0.0 ? 4.0 : 5.6).rgb);

  // sky: bright and warm at the horizon, deep and cool overhead, clouds for shape
  vec3 sky = mix(vec3(0.60, 0.545, 0.50), vec3(0.40, 0.455, 0.545), smoothstep(0.02, 0.40, el));
  sky = mix(sky, vec3(0.140, 0.200, 0.315), smoothstep(0.30, 0.90, el));
  float cloud = luma(seen);
  sky *= 0.55 + 0.75 * cloud;
  sky *= mix(vec3(1.12, 1.0, 0.88), vec3(0.86, 0.97, 1.14), az);

  // ground: a dark ridge, one lit band of sand, then shade
  // (straight ahead it stays light: a mirrored horizon there would draw an eye on every curve)
  float ahead = front * bell(az - 0.5, 0.20);
  vec3 sand = mix(mix(vec3(0.135, 0.117, 0.107), vec3(0.345, 0.298, 0.262), ahead), vec3(0.35, 0.290, 0.243), bell(el + 0.16, 0.13));
  sand = mix(sand, vec3(0.118, 0.098, 0.087), smoothstep(0.24, 0.60, -el));
  sand *= mix(1.25, 0.72, az) * (0.75 + 0.6 * luma(seen));
  vec3 c = mix(sand, sky, smoothstep(-0.085, 0.075, el + 0.030 * sin(az * 15.0) * front));

  // the ridge itself: a thin dark line that gives polished metal its drawing
  c *= 1.0 - 0.55 * front * (1.0 - ahead) * bell(el + 0.012 + 0.030 * sin(az * 15.0), 0.030);

  // a low sun, a bank of lit cloud, and two long reflections that draw the silhouette
  vec3 sun = normalize(vec3(-0.83, 0.30, 0.47));
  float s = max(dot(d, sun), 0.0);
  c += vec3(1.0, 0.68, 0.42) * (7.0 * pow(s, 240.0) + 0.80 * pow(s, 14.0));
  float bank = smoothstep(0.86, 0.975, dot(d, normalize(vec3(-0.46, 0.52, 0.72))));
  c += vec3(1.0, 0.955, 0.91) * 1.15 * bank;
  float bank2 = smoothstep(0.945, 0.985, dot(d, normalize(vec3(0.50, 0.34, 0.80))));
  c += vec3(0.80, 0.90, 1.0) * 0.62 * bank2;
  float tall = smoothstep(-0.30, -0.05, el) * (1.0 - smoothstep(0.50, 0.85, el));
  c += vec3(1.0, 0.83, 0.68) * 1.45 * bell(az - 0.085, 0.034) * tall;
  c += vec3(0.70, 0.82, 1.0) * 1.05 * bell(az - 0.925, 0.030) * tall;
  // the quiet part of the room, straight ahead
  c *= 1.0 - 0.42 * front * bell(az - 0.56, 0.12) * smoothstep(0.07, 0.26, el) * (1.0 - smoothstep(0.55, 0.85, el));
  return c;
}

void main() {
  vec3 d = normalize(faceDir(uFace, vUv * 2.0 - 1.0));
  if (uSoft == 0) { gl_FragColor = vec4(radiance(d), 1.0); return; }
  // wide lobe for satin surfaces
  vec3 t = normalize(abs(d.y) < 0.95 ? cross(d, vec3(0, 1, 0)) : cross(d, vec3(1, 0, 0))), b = cross(d, t);
  vec3 sum = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 72; i++) {
    float r = sqrt((float(i) + 0.5) / 72.0) * 0.86, a = float(i) * 2.399963;
    vec3 q = normalize(d + (t * cos(a) + b * sin(a)) * r);
    float k = exp(-r * r * 3.4);
    sum += min(textureLod(uSharp, q, 4.0).rgb, vec3(6.0)) * k; w += k;
  }
  gl_FragColor = vec4(sum / w, 1.0);
}
