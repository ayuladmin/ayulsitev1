attribute vec3 aPos;
attribute float aPiece;
attribute vec2 aOct;
attribute vec4 aData;            // ao, distance to fragment edge, order, rim
uniform vec3 uLo, uSpan;
uniform float uLift;
//#include common
//#include pose
//#include pieces
varying vec3 vRest, vWorld, vNormalW, vNormalR;
varying vec4 vData;
varying vec3 vState;             // opening, melting, role
varying float vSeed;

vec3 unoct(vec2 e) {
  vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0);
  return normalize(v);
}
void main() {
  vec3 rest = uLo + aPos * uSpan, n = unoct(aOct);
  Piece q = piece(int(aPiece + 0.5));
  float o = opening(q), m = melting(q);
  vec3 p = posed(rest), c = posed(q.centre);
  vec3 N = posedNormal(rest, n);
  if (o > 0.0) {
    float a = floatAngle(q, o);
    p = c + spin(p - c, q.axis, a) * (1.0 - 0.10 * o * q.role - 0.05 * m) + floatOffset(q, o);
    N = spin(N, q.axis, a);
  }
  vRest = rest; vNormalR = n; vNormalW = N; vData = aData; vState = vec3(o, m, q.role); vSeed = q.seed;
  p.y += uLift;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
