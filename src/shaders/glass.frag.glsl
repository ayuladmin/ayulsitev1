//#include common
uniform sampler2D uScene, uBlur1, uBlur2, uBlur3, uBlur4;
uniform sampler2D uField;        // r frost, g disturbance, b cleared
uniform vec2 uTexel;             // 1 / target size
uniform float uPxM, uTime, uLayers, uSpacing, uArtifact, uSweep, uTremor, uP;
uniform vec4 uSheet;
uniform vec4 uContact;           // x, y, age, strength
uniform vec3 uTouch;
varying vec2 vL;
varying vec3 vWorld;
varying vec4 vLook;
varying float vLayer, vHeight, vYaw;

vec4 through(vec2 uv, float l) {
  if (l < 1.0) return mix(textureLod(uScene, uv, 0.0), textureLod(uBlur1, uv, 0.0), l);
  if (l < 2.0) return mix(textureLod(uBlur1, uv, 0.0), textureLod(uBlur2, uv, 0.0), l - 1.0);
  if (l < 3.0) return mix(textureLod(uBlur2, uv, 0.0), textureLod(uBlur3, uv, 0.0), l - 2.0);
  return mix(textureLod(uBlur3, uv, 0.0), textureLod(uBlur4, uv, 0.0), min(l - 3.0, 1.0));
}

void main() {
  vec2 suv = gl_FragCoord.xy * uTexel;
  float seed = vLook.w, open = vLook.y, speed = abs(vLook.x);
  float t = vL.y * uPxM, H = vHeight * uPxM, ax = abs(vL.x);
  float px = 1.0 / uPxM;
  vec4 f = texture(uField, vec2(vL.x / (2.0 * uSheet.x) + 0.5, (vLayer + 0.5) / uLayers));
  float frost = mix(1.0, f.r, smoothstep(0.55, 1.0, uArtifact)), stir = f.g, clear = f.b;

  // ---- how this sheet bends what is behind it
  vec2 off = vec2(0.0);
  float n1 = vnoise(vec2(vL.x * 7.0 + seed * 31.0, uTime * 0.11 + seed * 9.0)) - 0.5;
  off.x += n1 * (0.0035 + 0.012 * frost) + (seed - 0.5) * 0.0032;
  off.y -= (t / H - 0.5) * vHeight * (0.12 + 0.30 * frost + 0.55 * open);
  off.x += sin(vYaw) * 0.045 * open;
  vec2 rel = vWorld.xy - uContact.xy;
  float d = length(rel);
  float wave = bell(d - uContact.z * 1.7, 0.055 + uContact.z * 0.05) * exp(-uContact.z * 1.9) * uContact.w;
  off += rel / (d + 0.02) * wave * 0.022;
  off.y += sin(uTime * 88.0 + vLayer * 1.7 + vL.x * 20.0) * 0.0013 * uTremor;
  off += (uTouch.xy - vWorld.xy) * stir * 0.10;               // a slight lens under the finger
  vec2 uv = suv + off * uPxM * uTexel;

  // ---- frosting: blur, then milk
  float l = clamp(frost * 3.7 + 0.55 * open + min(speed * 1.1, 1.3), 0.0, 4.0);
  vec4 s = through(uv, l);
  #ifndef LOW
  if (l < 1.7) {
    vec2 k = vec2((1.0 + 2.6 * open) * uTexel.x * uPxM * 0.0013, 0.0);
    s.r = mix(s.r, through(uv + k, l).r, 0.85);
    s.b = mix(s.b, through(uv - k, l).b, 0.85);
  }
  #endif
  float g0 = 1.0 - sat(t / H);
  float inside = smoothstep(0.15, 0.85, s.a) * (1.0 - open);        // the figure is close to the glass, the land is not
  float side = smoothstep(-0.44, 0.42, vL.x + vLook.w * 0.03);
  float up = sat(vWorld.y / 2.0);
  vec3 milk = mix(mix(vec3(0.470, 0.293, 0.198), vec3(0.668, 0.446, 0.336), up), mix(vec3(0.302, 0.236, 0.214), vec3(0.262, 0.275, 0.362), up), side);
  float edgeGlow = smoothstep(0.28, 0.446, ax);
  milk += mix(vec3(0.20, 0.115, 0.055), vec3(0.19, 0.145, 0.120), side) * edgeGlow;
  float haze = mix(0.62, 0.050 + 0.18 * frost, inside);
  haze *= 0.55 + 0.45 * mix(1.0, frost, inside * 0.6);
  haze *= 1.0 - 0.80 * clear;
  haze = mix(haze, 0.20 + 0.14 * g0, open);
  // on the shaded side the land behind gives up its warmth to the sky
  s.rgb = mix(s.rgb, luma(s.rgb) * vec3(0.92, 0.97, 1.10), side * 0.62 * (1.0 - inside) * (1.0 - open));
  vec3 col = mix(s.rgb, milk * (1.0 + 0.5 * open), haze);

  // ---- body of the sheet: dark right under the edge, lighter towards the next one
  float lw = max(0.0032 * uPxM, 1.05);
  float g = sat((t - lw) / max(H - lw, 1.0));
  col *= mix(mix(mix(0.80, 0.70, inside * 0.4), 1.055, pow(g, 0.62)), 1.12 - 0.22 * g, open);

  // ---- polished edge
  float top = smoothstep(-1.3, -0.4, t);      // laps a hair over the sheet above, so no light leaks between
  float edge = top * (1.0 - smoothstep(lw - 0.45, lw + 0.55, t));
  float under = smoothstep(lw - 0.4, lw + 0.4, t) * (1.0 - smoothstep(lw * 1.2, lw * 2.7, t));
  vec3 tint = mix(vec3(1.0, 0.72, 0.50), vec3(0.72, 0.80, 0.98), side);
  float glance = 0.5 + 0.5 * sin(vL.x * (3.0 + seed * 3.0) + seed * 40.0 + uTime * (0.10 + 0.10 * seed) + vYaw * 5.0);
  float bright = 0.21 + 0.20 * glance * glance;
  bright += 0.55 * bell(vWorld.y - uSweep, 0.085) * (0.45 + 0.55 * glance);
  bright += 0.75 * bell(vWorld.x - uTouch.x, 0.10) * stir + 0.10 * clear;
  bright += 0.6 * wave + 0.20 * open * (0.4 + 0.6 * glance);
  vec3 lineCol = col * mix(1.10, 0.95, inside) + tint * bright * mix(0.72, 0.92, inside);
  col *= 1.0 - 0.21 * under * (1.0 - 0.6 * open);
  col = mix(col, lineCol, edge * 0.94);

  // when it is on its own, the lower edge shows too
  float base = smoothstep(H - lw * 0.8 - 0.5, H - lw * 0.8 + 0.5, t) * open;
  col = mix(col, col + tint * (0.05 + 0.16 * glance), base);

  // ---- light caught inside a few of the sheets
  float pick = step(0.74, hash11(vLayer * 1.7 + 3.0));
  float at = mix(-0.40, 0.16, hash11(vLayer * 3.1)) + 0.03 * sin(uTime * 0.17 + seed * 20.0);
  float streak = pick * bell(vL.x - at, 0.045 + 0.085 * hash11(vLayer * 5.3)) * bell(g - 0.72, 0.42) * (0.75 + 0.25 * sin(uTime * 0.5 + seed * 30.0));
  col += vec3(1.0, 0.56, 0.27) * streak * 0.40 * (1.0 - inside * 0.55) * (1.0 - side * 0.5);
  float cool = step(0.72, hash11(vLayer * 2.3 + 8.0)) * bell(vL.x - mix(0.16, 0.42, hash11(vLayer * 6.1)), 0.05 + 0.07 * hash11(vLayer * 4.7)) * bell(g - 0.72, 0.36);
  col += vec3(0.33, 0.46, 1.0) * cool * 0.17 * (1.0 - inside * 0.6);

  // the ground side of each sheet, just inside the rods
  float wall = bell(ax - (uSheet.x - 0.007), 0.0055);
  col += mix(vec3(0.44, 0.33, 0.29), vec3(0.34, 0.37, 0.43), side) * wall * (0.55 - 0.3 * open);

  // ---- coverage
  float feather = px + min(speed * 0.016, 0.05);
  float body = 1.0 - smoothstep(uSheet.x - feather, uSheet.x + px, ax);
  float shut = 1.0 - smoothstep(H - 0.2, H + 0.8, t);
  // open sheets are clear: strongest at the polished edge, thinning towards the far side
  float cover = body * top * shut * mix(1.0, max(0.30 + 0.34 * g0 * g0, edge * 0.95), open);
  // past the rods only the polished edge continues, ending in a small bright tip
  float tipIn = (uSheet.y - ax) * uPxM;
  float pinW = lw * 1.35;
  float pin = smoothstep(-0.5, 0.5, t) * (1.0 - smoothstep(pinW - 0.4, pinW + 0.6, t)) * smoothstep(-0.3, 1.0, tipIn) * (1.0 - body);
  vec3 pinCol = (mix(vec3(0.22, 0.17, 0.14), vec3(0.19, 0.19, 0.21), side) + tint * (0.12 + 0.62 * bell(tipIn - 2.0, 1.8))) * (1.05 - 0.55 * t / pinW);
  col = mix(col, pinCol, sat(pin / max(pin + cover, 1e-3)));
  float a = sat(cover + pin) * smoothstep(0.0, 0.5, uArtifact);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
}
