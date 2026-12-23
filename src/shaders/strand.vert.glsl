// Liquid metal still holding the fragments to the body.
attribute vec4 aStrand;          // fragment index, angle, reach, seed
uniform float uLift;
//#include common
//#include pose
//#include pieces
varying vec3 vWorld, vNormalW, vRest, vNormalR;
varying float vAo, vPainted;
void main() {
  Piece q = piece(int(aStrand.x + 0.5));
  float o = opening(q);
  float life = smoothstep(0.02, 0.10, o) * (1.0 - smoothstep(0.60 + 0.34 * aStrand.w, 0.72 + 0.34 * aStrand.w, o));
  vec3 t1 = normalize(cross(q.normal, vec3(0.3, 1.0, 0.2))), t2 = cross(q.normal, t1);
  vec3 ring = (t1 * cos(aStrand.y) + t2 * sin(aStrand.y)) * q.radius * aStrand.z;
  vec3 c = posed(q.centre);
  vec3 A = posed(q.centre - q.normal * 0.02 + ring * 0.75);
  vec3 B = c + spin(ring * 0.85, q.axis, floatAngle(q, o)) * (1.0 - 0.10 * o) + floatOffset(q, o);
  float s = position.y;                       // 0 body .. 1 fragment
  vec3 D = B - A; float len = length(D) + 1e-4;
  vec3 dir = D / len, sx = normalize(cross(dir, vec3(0.21, 0.1, 0.97))), sy = cross(dir, sx);
  float sag = sin(s * PI);
  vec3 P = A + D * s + vec3(0.0, -1.0, 0.0) * sag * len * 0.10 + sx * sag * len * 0.10 * sin(aStrand.w * 30.0 + uTime * 0.5);
  float thick = 0.0190 * (0.45 + 0.9 * aStrand.w) / (1.0 + len * 6.0);
  float neck = mix(1.0, 0.20, sat(len * 5.0));
  float bead = 1.0 + 1.3 * bell(s - fract(uTime * 0.13 + aStrand.w), 0.09) * sat(len * 6.0);
  float radius = thick * mix(1.9, neck * bead, sag) * life;
  vec3 n = sx * position.x + sy * position.z;
  P += n * radius; P.y += uLift;
  vWorld = P; vNormalW = n; vNormalR = n; vRest = P; vAo = 0.95; vPainted = 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}
