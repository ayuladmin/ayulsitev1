import { HalfFloatType, LinearFilter, Mesh, NoBlending, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type WebGLRenderer } from 'three';
import type { Quality } from '../../core/quality';
import { FullscreenPass, triangle } from './fullscreen';
import { shaders } from './shaders';
import { U } from './uniforms';

/** Blur levels are fixed in pixels per metre, so frost looks the same on every screen. */
const DENSITY = [190, 95, 47, 23];

const material = (fragment: string, uniforms: ShaderMaterial['uniforms']) =>
  new ShaderMaterial({ vertexShader: shaders.fullscreen, fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });

/**
 * One frame:
 *   world (landscape, rear rods, base, figure)  ->  multisampled HDR
 *   four blurred copies of it
 *   glass, front rods and dust composited over it, refracting from those copies
 *   bloom and grade to the screen
 * The glass never needs the scene drawn twice, however many sheets there are.
 */
export class RenderRig {
  private pass = new FullscreenPass();
  private world: WebGLRenderTarget;
  private comp: WebGLRenderTarget;
  private chain: [WebGLRenderTarget, WebGLRenderTarget][];
  private bloom: [WebGLRenderTarget, WebGLRenderTarget][];
  private blur = material(shaders.blur, { uTex: { value: null }, uStep: { value: new Vector2() }, uMode: { value: 0 } });
  private copy = material(shaders.copy, { uTex: { value: null } });
  private grade = material(shaders.grade, {
    uTex: { value: null }, uBloomA: { value: null }, uBloomB: { value: null }, uOut: { value: new Vector2() },
    uTime: U.uTime, uLight: U.uLight, uBloom: { value: 0.085 }, uGrain: { value: 0.019 },
  });
  width = 1;
  height = 1;

  constructor(private gl: WebGLRenderer, quality: Quality) {
    const rt = (depth = false, samples = 0) =>
      new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: depth, stencilBuffer: false, samples, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
    this.world = rt(true, quality.samples);
    this.comp = rt();
    this.chain = DENSITY.map(() => [rt(), rt()]);
    this.bloom = [0, 1].map(() => [rt(), rt()]);
    gl.autoClear = false;
  }

  /** Builds every shader side by side, without holding up the page. */
  async build(world: Scene, glass: Scene, camera: Camera) {
    const passes = new Scene();
    const shape = triangle();
    passes.add(...[this.blur, this.copy, this.grade].map((m) => new Mesh(shape, m)));
    await Promise.all([world, glass, passes].map((s) => this.gl.compileAsync(s, camera)));
    shape.dispose();
  }

  resize(cssW: number, cssH: number, ratio: number, scale: number) {
    const w = (this.width = Math.max(2, Math.round(cssW * ratio)));
    const h = (this.height = Math.max(2, Math.round(cssH * ratio)));
    this.world.setSize(w, h);
    this.comp.setSize(w, h);
    this.chain.forEach((pair, i) => {
      const k = Math.min(DENSITY[i] / scale, ratio / 1.5);
      pair.forEach((t) => t.setSize(Math.max(4, Math.round(cssW * k)), Math.max(4, Math.round(cssH * k))));
    });
    this.bloom.forEach((pair, i) => {
      const k = i ? 1 / 14 : 1 / 5;
      pair.forEach((t) => t.setSize(Math.max(4, Math.round(cssW * k)), Math.max(4, Math.round(cssH * k))));
    });
    U.uTexel.value.set(1 / w, 1 / h);
  }

  private step(src: WebGLRenderTarget, dst: WebGLRenderTarget, mode: number, x: number, y: number) {
    const u = this.blur.uniforms;
    u.uTex.value = src.texture;
    u.uMode.value = mode;
    u.uStep.value.set(x, y);
    this.pass.render(this.gl, this.blur, dst);
  }

  private soften(src: WebGLRenderTarget, [a, b]: [WebGLRenderTarget, WebGLRenderTarget], mode = 0) {
    // spread sixteen taps over one destination texel
    this.step(src, a, mode, 1 / a.width / 4, 1 / a.height / 4);
    this.step(a, b, 1, 1 / a.width, 0);
    this.step(b, a, 1, 0, 1 / a.height);
  }

  render(world: Scene, glass: Scene, camera: Camera) {
    const { gl } = this;
    gl.setRenderTarget(this.world);
    gl.clear(true, true, false);
    gl.render(world, camera);

    this.chain.forEach((pair, i) => this.soften(i ? this.chain[i - 1][0] : this.world, pair));
    U.uScene.value = this.world.texture;
    U.uBlur1.value = this.chain[0][0].texture;
    U.uBlur2.value = this.chain[1][0].texture;
    U.uBlur3.value = this.chain[2][0].texture;
    U.uBlur4.value = this.chain[3][0].texture;

    this.copy.uniforms.uTex.value = this.world.texture;
    this.pass.render(gl, this.copy, this.comp);
    gl.render(glass, camera);

    this.soften(this.comp, this.bloom[0], 2);
    this.soften(this.bloom[0][0], this.bloom[1]);

    const g = this.grade.uniforms;
    g.uTex.value = this.comp.texture;
    g.uBloomA.value = this.bloom[0][0].texture;
    g.uBloomB.value = this.bloom[1][0].texture;
    gl.getDrawingBufferSize(g.uOut.value);
    this.pass.render(gl, this.grade, null);
  }

  dispose() {
    [this.world, this.comp, ...this.chain.flat(), ...this.bloom.flat()].forEach((t) => t.dispose());
    [this.blur, this.copy, this.grade].forEach((m) => m.dispose());
    this.pass.dispose();
  }
}
