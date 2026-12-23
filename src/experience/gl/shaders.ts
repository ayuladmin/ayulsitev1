import atmosphere from '../../shaders/atmosphere.glsl?raw';
import baseFrag from '../../shaders/base.frag.glsl?raw';
import baseVert from '../../shaders/base.vert.glsl?raw';
import blurFrag from '../../shaders/blur.frag.glsl?raw';
import chromeFrag from '../../shaders/chrome.frag.glsl?raw';
import chromeVert from '../../shaders/chrome.vert.glsl?raw';
import common from '../../shaders/common.glsl?raw';
import copyFrag from '../../shaders/copy.frag.glsl?raw';
import dustFrag from '../../shaders/dust.frag.glsl?raw';
import dustVert from '../../shaders/dust.vert.glsl?raw';
import fullscreen from '../../shaders/fullscreen.vert.glsl?raw';
import glassFrag from '../../shaders/glass.frag.glsl?raw';
import glassVert from '../../shaders/glass.vert.glsl?raw';
import gradeFrag from '../../shaders/grade.frag.glsl?raw';
import hardwareFrag from '../../shaders/hardware.frag.glsl?raw';
import hardwareVert from '../../shaders/hardware.vert.glsl?raw';
import landscapeFrag from '../../shaders/landscape.frag.glsl?raw';
import metal from '../../shaders/metal.glsl?raw';
import ocean from '../../shaders/ocean.glsl?raw';
import pieces from '../../shaders/pieces.glsl?raw';
import pose from '../../shaders/pose.glsl?raw';
import probeFrag from '../../shaders/probe.frag.glsl?raw';
import shellFrag from '../../shaders/shell.frag.glsl?raw';
import shellVert from '../../shaders/shell.vert.glsl?raw';
import strandVert from '../../shaders/strand.vert.glsl?raw';
import terrain from '../../shaders/terrain.glsl?raw';

const chunks: Record<string, string> = { common, metal, pose, pieces, terrain, ocean, atmosphere };

/** Resolves `//#include name` lines against the shared chunks above. */
const build = (src: string) => src.replace(/^[ \t]*\/\/#include (\w+)$/gm, (_, name: string) => chunks[name] ?? '');

export const shaders = {
  fullscreen,
  landscape: build(`//#include common\n${landscapeFrag}`),
  probe: build(`//#include common\n${probeFrag}`),
  shell: { vertex: build(shellVert), fragment: build(shellFrag) },
  chrome: { vertex: build(chromeVert), fragment: build(chromeFrag) },
  strand: { vertex: build(strandVert) },
  glass: { vertex: build(glassVert), fragment: build(glassFrag) },
  hardware: { vertex: build(hardwareVert), fragment: build(hardwareFrag) },
  base: { vertex: build(baseVert), fragment: build(baseFrag) },
  dust: { vertex: build(dustVert), fragment: build(dustFrag) },
  blur: blurFrag,
  copy: copyFrag,
  grade: build(gradeFrag),
};
