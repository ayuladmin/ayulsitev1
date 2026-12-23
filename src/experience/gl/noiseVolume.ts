import { Data3DTexture, LinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { hash } from '../../core/math';

/** Tileable gradient noise with its analytic gradient, so one fetch gives a surface normal. */
export function createNoiseVolume(size = 48, period = 6) {
  const g = new Float32Array(period ** 3 * 3);
  for (let i = 0; i < period ** 3; i++) {
    const z = hash(i * 1.37 + 5) * 2 - 1;
    const a = hash(i * 2.11 + 9) * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    g[i * 3] = r * Math.cos(a);
    g[i * 3 + 1] = r * Math.sin(a);
    g[i * 3 + 2] = z;
  }
  const data = new Uint8Array(size ** 3 * 4);
  const k = period / size;
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const slope = (t: number) => 30 * t * t * (t * (t - 2) + 1);
  const c = new Float32Array(8 * 4);
  let o = 0;
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const px = x * k, py = y * k, pz = z * k;
        const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
        const fx = px - ix, fy = py - iy, fz = pz - iz;
        for (let j = 0; j < 8; j++) {
          const ox = j & 1, oy = (j >> 1) & 1, oz = j >> 2;
          const q = (((iz + oz) % period) * period + ((iy + oy) % period)) * period + ((ix + ox) % period);
          const gx = g[q * 3], gy = g[q * 3 + 1], gz = g[q * 3 + 2];
          c[j * 4] = gx;
          c[j * 4 + 1] = gy;
          c[j * 4 + 2] = gz;
          c[j * 4 + 3] = gx * (fx - ox) + gy * (fy - oy) + gz * (fz - oz);
        }
        const ux = fade(fx), uy = fade(fy), uz = fade(fz);
        const wx = [1 - ux, ux], wy = [1 - uy, uy], wz = [1 - uz, uz];
        const dx = [-slope(fx), slope(fx)], dy = [-slope(fy), slope(fy)], dz = [-slope(fz), slope(fz)];
        let v = 0, nx = 0, ny = 0, nz = 0;
        for (let j = 0; j < 8; j++) {
          const a = j & 1, b = (j >> 1) & 1, d = j >> 2;
          const w = wx[a] * wy[b] * wz[d], val = c[j * 4 + 3];
          v += val * w;
          nx += c[j * 4] * w + val * dx[a] * wy[b] * wz[d];
          ny += c[j * 4 + 1] * w + val * wx[a] * dy[b] * wz[d];
          nz += c[j * 4 + 2] * w + val * wx[a] * wy[b] * dz[d];
        }
        const e = (t: number, s: number) => Math.max(0, Math.min(255, Math.round((t * s * 0.5 + 0.5) * 255)));
        data[o++] = e(nx, 0.6);
        data[o++] = e(ny, 0.6);
        data[o++] = e(nz, 0.6);
        data[o++] = e(v, 1.5);
      }
  const t = new Data3DTexture(data, size, size, size);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
