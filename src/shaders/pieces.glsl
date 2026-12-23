// Five texels per fragment of shell:
//  centroid.xyz, order | offset.xyz, role | axis.xyz, angle | anchor.xyz, radius | normal.xyz, random
uniform sampler2D uPieces;
uniform float uP;

struct Piece { vec3 centre; float order; vec3 offset; float role; vec3 axis; float angle; vec3 anchor; float radius; vec3 normal; float seed; };

Piece piece(int i) {
  vec4 a = texelFetch(uPieces, ivec2(0, i), 0), b = texelFetch(uPieces, ivec2(1, i), 0), c = texelFetch(uPieces, ivec2(2, i), 0), d = texelFetch(uPieces, ivec2(3, i), 0), e = texelFetch(uPieces, ivec2(4, i), 0);
  return Piece(a.xyz, a.w, b.xyz, b.w, c.xyz, c.w, d.xyz, d.w, e.xyz, e.w);
}
// how far a fragment has left the body
float opening(Piece q) {
  float t0 = 0.415 + q.order * 0.215 + q.seed * 0.03;
  return smoothstep(t0, t0 + (q.role > 0.5 ? 0.30 : 0.17), uP);
}
// fragments that do not stay suspended melt back into the metal beneath
float melting(Piece q) {
  if (q.role > 0.5) return 0.0;
  float t0 = 0.455 + q.order * 0.235 + q.seed * 0.03;
  return smoothstep(t0, t0 + 0.17, uP);
}
vec3 floatOffset(Piece q, float o) {
  if (q.role < 0.5) return q.normal * 0.016 * o;
  float lively = o * o;
  vec3 idle = vec3(sin(uTime * 0.47 + q.seed * 40.0), sin(uTime * 0.61 + q.seed * 70.0), sin(uTime * 0.39 + q.seed * 20.0)) * 0.0055 * lively;
  // leave along the surface first, then drift to a place of its own
  return q.normal * 0.055 * smoothstep(0.0, 0.4, o) * (1.0 - 0.6 * o) + q.offset * o * o * (3.0 - 2.0 * o) + idle;
}
float floatAngle(Piece q, float o) { return q.role > 0.5 ? q.angle * o * o + 0.05 * o * sin(uTime * 0.35 + q.seed * 50.0) : 0.0; }
