import { BufferAttribute, BufferGeometry, Camera, Mesh, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';

/** A single oversized triangle: cheaper than a quad and free of a diagonal seam. */
export const triangle = () => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return g;
};

export class FullscreenPass {
  private scene = new Scene();
  private camera = new Camera();
  private mesh = new Mesh(triangle());

  constructor() {
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.scene.matrixAutoUpdate = false;
  }

  render(gl: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null, face = 0) {
    this.mesh.material = material;
    gl.setRenderTarget(target, face);
    gl.render(this.scene, this.camera);
  }

  dispose() {
    this.mesh.geometry.dispose();
  }
}
