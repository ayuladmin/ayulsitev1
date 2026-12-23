import { BufferAttribute, BufferGeometry, DataTexture, FloatType, InterleavedBuffer, InterleavedBufferAttribute, NearestFilter, RGBAFormat } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

interface MeshMeta { verts: number; stride: number; count: number; v: [number, number]; i: [number, number] }
interface Meta {
  lo: [number, number, number];
  hi: [number, number, number];
  pieces: number;
  crack: { x0: number; x1: number; y0: number; y1: number };
  /** how far, in metres, a full step of the body's hidden position reaches */
  reach: number;
  meshes: Record<'shell' | 'rim' | 'body', MeshMeta>;
  pieceData: [number, number];
}
export interface FigureData {
  meta: Meta;
  shell: BufferGeometry;
  rim: BufferGeometry;
  body: BufferGeometry;
  pieces: DataTexture;
  /** indices of the fragments that stay suspended */
  floating: number[];
  dispose(): void;
}

/** The same 16-byte vertex seen through three typed windows. */
function geometryOf(vertices: Uint8Array, indices: Uint32Array) {
  const g = new BufferGeometry();
  const u16 = new InterleavedBuffer(new Uint16Array(vertices.buffer), 8);
  const i16 = new InterleavedBuffer(new Int16Array(vertices.buffer), 8);
  const u8 = new InterleavedBuffer(vertices, 16);
  g.setAttribute('aPos', new InterleavedBufferAttribute(u16, 3, 0, true));
  g.setAttribute('aPiece', new InterleavedBufferAttribute(u16, 1, 3, false));
  g.setAttribute('aOct', new InterleavedBufferAttribute(i16, 2, 4, true));
  g.setAttribute('aData', new InterleavedBufferAttribute(u8, 4, 12, true));
  g.setIndex(new BufferAttribute(indices, 1));
  return g;
}

/** One empty triangle in the real layout: lets the shaders be readied before the model arrives. */
export function emptyFigure(): Pick<FigureData, 'shell' | 'rim' | 'body' | 'floating'> {
  const g = geometryOf(new Uint8Array(48), new Uint32Array(3));
  return { shell: g, rim: g, body: g, floating: [0] };
}

/** Reads `figure.bin`: a short JSON header followed by meshopt-compressed streams. */
export async function decodeFigure(buffer: ArrayBuffer): Promise<FigureData> {
  await MeshoptDecoder.ready;
  const view = new DataView(buffer);
  if (String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== 'AYUL') throw new Error('figure.bin: unknown format');
  const head = view.getUint32(4, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, head))) as Meta;
  const at = 8 + head;
  const slice = ([o, l]: [number, number]) => new Uint8Array(buffer, at + o, l);

  const geometry = (m: MeshMeta) => {
    const v = new Uint8Array(m.verts * m.stride);
    MeshoptDecoder.decodeVertexBuffer(v, m.verts, m.stride, slice(m.v));
    const i = new Uint32Array(m.count);
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(i.buffer), m.count, 4, slice(m.i));
    return geometryOf(v, i);
  };

  const raw = slice(meta.pieceData);
  const f = new Float32Array(raw.slice().buffer);
  const pieces = new DataTexture(f, 5, meta.pieces, RGBAFormat, FloatType);
  pieces.minFilter = pieces.magFilter = NearestFilter;
  pieces.generateMipmaps = false;
  pieces.needsUpdate = true;
  const floating: number[] = [];
  for (let k = 0; k < meta.pieces; k++) if (f[k * 20 + 7] > 0.5) floating.push(k);

  const shell = geometry(meta.meshes.shell);
  const rim = geometry(meta.meshes.rim);
  const body = geometry(meta.meshes.body);
  return {
    meta, shell, rim, body, pieces, floating,
    dispose() {
      shell.dispose();
      rim.dispose();
      body.dispose();
      pieces.dispose();
    },
  };
}
