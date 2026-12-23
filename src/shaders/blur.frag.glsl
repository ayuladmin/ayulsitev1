uniform sampler2D uTex;
uniform vec2 uStep;              // one source texel, along x or y; both for a downsample
uniform float uMode;             // 0 downsample, 1 gaussian, 2 bright pass
varying vec2 vUv;
void main() {
  if (uMode < 0.5) {
    vec4 c = vec4(0.0);
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) c += textureLod(uTex, vUv + (vec2(x, y) - 1.5) * uStep, 0.0);
    gl_FragColor = c / 16.0;
  } else if (uMode < 1.5) {
    vec4 c = textureLod(uTex, vUv, 0.0) * 0.1964825501511404;
    c += (textureLod(uTex, vUv + uStep * 1.411764705882353, 0.0) + textureLod(uTex, vUv - uStep * 1.411764705882353, 0.0)) * 0.2969069646728344;
    c += (textureLod(uTex, vUv + uStep * 3.294117647058823, 0.0) + textureLod(uTex, vUv - uStep * 3.294117647058823, 0.0)) * 0.09447039785044732;
    c += (textureLod(uTex, vUv + uStep * 5.176470588235294, 0.0) + textureLod(uTex, vUv - uStep * 5.176470588235294, 0.0)) * 0.010381362401148057;
    gl_FragColor = c;
  } else {
    vec4 c = vec4(0.0);
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
      vec3 s = min(textureLod(uTex, vUv + (vec2(x, y) - 1.5) * uStep, 0.0).rgb, vec3(8.0));
      float l = max(s.r, max(s.g, s.b));
      c.rgb += s * smoothstep(0.95, 2.6, l);
    }
    gl_FragColor = c / 16.0;
  }
}
