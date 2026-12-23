import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NoBlending, ShaderMaterial, WebGLCubeRenderTarget, type Texture, type WebGLRenderer } from 'three';
import { FullscreenPass } from './fullscreen';
import { shaders } from './shaders';
import { U } from './uniforms';

export const probeMaterial = () =>
  new ShaderMaterial({
    vertexShader: shaders.fullscreen,
    fragmentShader: shaders.probe,
    uniforms: { uPlate: { value: null }, uSharp: { value: null }, uFace: { value: 0 }, uSoft: { value: 0 }, uHorizon: U.uHorizon },
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });

/** Renders the landscape into two cube maps: a sharp one for chrome, a soft one for satin metal. */
export function buildProbe(gl: WebGLRenderer, material: ShaderMaterial, plate: Texture) {
  const make = (size: number, mips: boolean) =>
    new WebGLCubeRenderTarget(size, {
      type: HalfFloatType,
      depthBuffer: false,
      generateMipmaps: mips,
      minFilter: mips ? LinearMipmapLinearFilter : LinearFilter,
      magFilter: LinearFilter,
    });
  const sharp = make(512, true);
  const soft = make(48, false);
  const pass = new FullscreenPass();
  material.uniforms.uPlate.value = plate;
  const auto = gl.autoClear;
  gl.autoClear = false;
  for (const [target, isSoft] of [[sharp, 0], [soft, 1]] as const) {
    material.uniforms.uSoft.value = isSoft;
    material.uniforms.uSharp.value = isSoft ? sharp.texture : null;
    const mips = target.texture.generateMipmaps;
    for (let f = 0; f < 6; f++) {
      material.uniforms.uFace.value = f;
      target.texture.generateMipmaps = mips && f === 5; // once, when all six faces are in
      pass.render(gl, material, target, f);
    }
  }
  gl.setRenderTarget(null);
  gl.autoClear = auto;
  pass.dispose();
  U.uEnv.value = sharp.texture;
  U.uEnvSoft.value = soft.texture;
  return () => {
    sharp.dispose();
    soft.dispose();
  };
}
