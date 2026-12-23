vec2 grassSway(vec2 p, float w, float t) {
  if (w < 0.01) return vec2(0.0);
  float gust = 0.55 + 0.45 * sin(t * 0.37 + p.x * 9.0);
  float a = sin(t * 1.55 + p.x * 95.0 + p.y * 40.0) * 0.6 + sin(t * 2.6 + p.x * 210.0) * 0.4;
  return vec2(a, -0.18 * abs(a)) * w * gust * 0.00125;
}

// slow light over the dunes, so the ground is never quite the same
vec3 cloudShadow(vec2 p, float d, float t) {
  float n = fbm(p * vec2(1.7, 3.4) + vec2(-t * 0.012, t * 0.004));
  return vec3(1.0) - vec3(0.13, 0.12, 0.10) * smoothstep(0.42, 0.72, n) * smoothstep(0.2, 0.5, d);
}

// thin sheets of blown sand, only where the light already catches a crest
vec3 sandVeil(vec2 p, float d, float lum, float t) {
  float along = p.x * 5.0 - t * 0.085, across = (p.y - p.x * 0.16) * 46.0;
  float n = vnoise(vec2(along, across)) * vnoise(vec2(along * 2.3 + 7.0, across * 0.45 - t * 0.05));
  return SUN_TINT * n * n * smoothstep(0.30, 0.6, d) * smoothstep(0.03, 0.28, lum) * 0.16;
}

vec3 groundContact(vec3 col, vec2 g, float on) {
  float ax = max(abs(g.x) - 0.508, 0.0);
  float contact = bell(ax, 0.045) * bell(g.y + 0.012, 0.030);
  float pool = bell(ax, 0.22) * bell(g.y + 0.02, 0.075);
  float run = max(g.x - 0.42, 0.0);
  float thrown = smoothstep(0.0, 0.14, run) * exp(-run * 1.05) * bell(g.y - 0.004 + run * 0.018, 0.020 + run * 0.045);
  // the crest it stands on still has the sun
  float crest = bell(g.x + 0.22, 1.00) * bell(g.y + 0.004, 0.062);
  col *= 1.0 + vec3(2.30, 1.95, 1.60) * crest * on;
  float shade = 1.0 - (1.0 - 0.80 * contact) * (1.0 - 0.34 * pool) * (1.0 - 0.62 * thrown);
  col *= 1.0 - shade * on * vec3(0.96, 0.98, 1.0);
  // light thrown back by the metal and the lit edge of the glass
  float glow = bell(g.x + 0.36, 0.55) * bell(g.y + 0.058, 0.040);
  col += SUN_TINT * glow * 0.085 * on;
  return col;
}
