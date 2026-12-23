attribute vec4 aState;           // slide x, depth z, yaw, bend
attribute vec4 aLook;            // slide velocity, openness, glow, seed
attribute float aLayer;
uniform float uSpacing, uBottom, uPxM, uTime;
uniform vec4 uSheet;             // body half width, edge half width, front z, bulge
uniform vec3 uTouch;
varying vec2 vL;
varying vec3 vWorld;
varying vec4 vLook;
varying float vLayer, vHeight, vYaw;
void main() {
  float open = aLook.y;
  // opening, each sheet tips a little so its face can be seen, not only its edge
  float tip = 0.62 + 0.38 * sin(aLook.w * 40.0 + aLayer * 0.4);
  float h = mix(uSpacing, 0.040 + 0.044 * tip, open);
  float pad = 1.5 / uPxM;
  float x = position.x * (uSheet.y + pad);
  float drop = mix(-pad, h + pad, position.y);
  float curve = 1.0 - (x * x) / (uSheet.y * uSheet.y);
  vec3 p = vec3(x, 0.0, uSheet.z + uSheet.w * curve);
  // each sheet turns about its own upright axis
  float c = cos(aState.z), s = sin(aState.z);
  p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z);
  p.x += aState.x; p.z += aState.y;
  p.y = uBottom + (aLayer + 1.0) * uSpacing - drop + (h - uSpacing) * 0.35;
  p.z -= open * drop * 1.6;
  float away = (x + aState.x - uTouch.x) / 0.16, near = exp(-away * away);
  p.y += aState.w * near;
  // drawn by hand, no sheet is quite straight; neighbours wander together
  p.y += (0.0027 * sin(x * 5.4 + aLayer * 0.115 + uTime * 0.05) + 0.0011 * sin(x * 13.5 - aLayer * 0.21 - uTime * 0.07)) * (1.0 - 0.6 * open);
  vL = vec2(x, drop); vWorld = p; vLook = aLook; vLayer = aLayer; vHeight = h; vYaw = aState.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
