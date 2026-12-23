// Rods and finials are drawn as camera-facing slabs and shaded as true
// cylinders and spheres, which keeps a 5px rod perfectly clean.
attribute vec4 aItem;            // x, y centre, z, kind (0 rod, 1 sphere, 2 collar)
attribute vec2 aSize;            // half width, half height
uniform float uPxM, uArtifact;
varying vec2 vQ;
varying vec2 vHalf;
varying float vKind;
varying vec3 vWorld;
void main() {
  float pad = 1.0 / uPxM;
  vHalf = aSize;
  vQ = position.xy * (aSize + pad);
  vKind = aItem.w;
  vec3 p = aItem.xyz + vec3(vQ, 0.0);
  p.y -= (1.0 - uArtifact) * 0.02;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
