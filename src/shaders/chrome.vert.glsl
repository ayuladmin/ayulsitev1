attribute vec3 aPos;
attribute vec2 aOct;
attribute vec4 aData;            // ao, and the way back to where this point hides under the clothes
uniform vec3 uLo, uSpan;
uniform float uLift, uShrink, uGrow, uReach;
//#include common
//#include pose
uniform highp sampler3D uNoise;
uniform float uFlow;
varying vec3 vRest, vWorld, vNormalW, vNormalR;
varying float vAo, vPainted;
vec3 unoct(vec2 e) {
  vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0);
  return normalize(v);
}
void main() {
  // he starts slight, hidden in his clothes, and comes into his full build as they leave him
  vec3 full = uLo + aPos * uSpan, n = unoct(aOct);
  vec3 rest = full + (aData.yzw * 255.0 - 128.0) / 127.0 * uReach * (1.0 - uGrow);
  float swell = (texture(uNoise, full * vec3(1.7, 1.1, 1.7) + vec3(0.0, -uTime * 0.018, uTime * 0.011)).a - 0.5) * 2.0;
  vec3 p = posed(rest) + posedNormal(rest, n) * (swell * 0.0042 * uFlow - uShrink);
  p *= 1.0 + 0.055 * uGrow;      // and stands a little larger than the figure that held him
  p.y += uLift;
  // hands and toes are too fine for the painted light
  float hand = smoothstep(0.158, 0.172, abs(full.x)) * smoothstep(0.735, 0.750, full.y) * (1.0 - smoothstep(0.955, 0.985, full.y));
  vPainted = (1.0 - hand) * smoothstep(0.035, 0.075, full.y);
  vRest = full; vWorld = p; vNormalR = n; vNormalW = posedNormal(rest, n); vAo = aData.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
