// Clouds: two copies slide with the wind and cross-fade, each resetting unseen.
void drift(float t, vec2 dir, out vec2 flow, out vec2 next, out float beat) {
  float a = fract(t);
  flow = dir * (a - 0.5);
  next = dir * (fract(t + 0.5) - 0.5);
  beat = abs(a * 2.0 - 1.0);
  beat = beat * beat * (3.0 - 2.0 * beat);
}

vec2 heatHaze(vec2 p, float horizon, float t) {
  float band = bell(p.y - horizon - 0.02, 0.045) * (1.0 - smoothstep(0.05, 0.55, p.x));
  return (vec2(vnoise(vec2(p.x * 70.0, p.y * 190.0 - t * 2.2)), vnoise(vec2(p.x * 90.0 + 4.0, p.y * 160.0 - t * 1.9))) - 0.5) * 0.0011 * band;
}

vec3 mistColour(vec2 p) { return mix(vec3(0.98, 0.66, 0.42), vec3(0.60, 0.54, 0.51), smoothstep(0.05, 0.85, p.x)); }

float mist(vec2 p, float d, float horizon, float t) {
  float where = bell(p.y - horizon - 0.035, 0.075) * smoothstep(0.08, 0.2, d) * (1.0 - smoothstep(0.42, 0.62, d));
  float n = fbm(vec2(p.x * 4.2 - t * 0.016, p.y * 11.0 + t * 0.006));
  return where * smoothstep(0.34, 0.78, n) * 0.34;
}

// air between here and the last ridges over the sea
vec3 airBetween(vec3 col, vec2 p, float d) {
  float far = smoothstep(0.03, 0.10, d) * (1.0 - smoothstep(0.15, 0.21, d)) * smoothstep(0.58, 0.74, p.x);
  return mix(col, vec3(0.245, 0.243, 0.258), far * 0.26);
}
