// One photographic plate, broken back into terrain, ocean and air.
uniform sampler2D uPlate;
uniform sampler2D uMask;        // r depth (0 sky .. 1 foreground), g ocean, b grass
uniform vec2 uView;             // css px
uniform vec4 uPlateMap;         // span.xy, centre.xy
uniform vec3 uStand;            // artifact centre x, base y, px per metre (css px)
uniform vec2 uPan;              // parallax, -1..1
uniform vec2 uAnchor;           // the point the camera moves towards, on the plate
uniform float uPush, uTime, uLight, uFocus, uHorizon, uArtifact, uWarmth, uLod, uCrop;
varying vec2 vUv;

// the plate is never seen at an angle, so its level of detail is one known number
// (positions are always on the whole landscape, even where only its middle was sent)
vec3 plate(vec2 p, float lod) { return unshoulder(textureLod(uPlate, vec2((p.x - 0.5) * uCrop + 0.5, 1.0 - p.y), lod).rgb); }

//#include terrain
//#include ocean
//#include atmosphere

vec2 travel(vec2 p, float d) {
  // distant 2–4px, middle 4–8px, foreground 10–18px
  vec2 px = uPan * mix(2.6, 14.5, d * d * 0.55 + d * 0.45);
  p -= px / uView * uPlateMap.xy;
  return uAnchor + (p - uAnchor) / (1.0 + uPush * (0.25 + 0.95 * d));
}

void main() {
  vec2 screen = vec2(vUv.x, 1.0 - vUv.y);
  vec2 p0 = (screen - 0.5) * uPlateMap.xy + uPlateMap.zw;
  float d = texture(uMask, vec2(p0.x, 1.0 - p0.y)).r;
  vec2 p = travel(p0, d);
  vec3 m = texture(uMask, vec2(p.x, 1.0 - p.y)).rgb;
  p = travel(p0, m.r);
  m = texture(uMask, vec2(p.x, 1.0 - p.y)).rgb;
  float sky = 1.0 - smoothstep(0.0, 0.10, m.r);
  float lod = max(uLod + uFocus * (1.0 - 0.75 * m.r), 0.0);

  p += grassSway(p, m.b, uTime);
  p += heatHaze(p, uHorizon, uTime) * (1.0 - m.g);

  vec3 col;
  vec2 flow; float beat;
  if (sky > 0.02) {
    vec2 wind = vec2(0.017, -0.0012) * sky, next;
    drift(uTime / 38.0, wind, flow, next, beat);
    col = mix(plate(p - flow, lod), plate(p - next, lod), beat);
  } else if (m.g > 0.02) {
    col = ocean(p, m.g, lod);
  } else {
    col = plate(p, lod);
  }

  float lum = luma(col);
  col *= cloudShadow(p, m.r, uTime);
  col += sandVeil(p, m.r, lum, uTime);
  col = airBetween(col, p, m.r * (1.0 - m.g));
  col = mix(col, mistColour(p), mist(p, m.r, uHorizon, uTime) * (1.0 - 0.94 * m.g)); // it lies on the land, never on the water

  // the sculpture's weight and light on the sand
  vec2 px = vec2(screen.x, screen.y) * uView;
  vec2 g = vec2(px.x - uStand.x, uStand.y - px.y) / uStand.z;
  col = groundContact(col, g, uArtifact);

  // the ground nearest the eye falls into shadow
  col *= mix(1.0, 0.33, smoothstep(0.882, 0.966, screen.y));

  // opening: the land rises out of a warm, almost closed exposure
  float open = uLight;
  float front = sat((open * 1.5 - (1.0 - bell(screen.x + 0.05 - open * 0.7, 0.75)) * 0.5));
  col *= mix(0.045, 1.0, front * front * (3.0 - 2.0 * front));
  col = mix(vec3(luma(col)) * vec3(1.25, 0.86, 0.62), col, smoothstep(0.1, 0.9, open));
  col *= 1.0 + uWarmth * vec3(0.045, 0.018, 0.0);

  gl_FragColor = vec4(col, 0.0);
}
