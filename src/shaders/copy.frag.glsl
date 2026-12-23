uniform sampler2D uTex;
varying vec2 vUv;
void main() { gl_FragColor = vec4(textureLod(uTex, vUv, 0.0).rgb, 1.0); }
