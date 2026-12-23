import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, Texture } from 'three';
import { decodeFigure, type FigureData } from '../experience/gl/figureData';
import { crackUrl, figureFile, figureLightUrl, image, maskUrl, plateUrl } from './assets';
import { PLATE_ASPECT } from './layout';

export interface Plate {
  colour: Texture;
  mask: Texture;
  /** how many times wider the whole landscape is than this picture of its middle */
  crop: number;
}

async function texture(url: string, colour: boolean, mips: boolean) {
  const t = new Texture(await image(url));
  t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  t.generateMipmaps = mips;
  t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
  t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Turns the downloaded files into GPU-ready resources, each made once and shared. */
class LoadingManager {
  private plates = new Map<boolean, Promise<Plate>>();
  private maskPromise?: Promise<Texture>;
  private figurePromise?: Promise<FigureData>;
  private crackPromise?: Promise<Texture>;
  private figureLightPromise?: Promise<Texture>;

  plate(middleOnly: boolean) {
    let p = this.plates.get(middleOnly);
    if (!p) {
      this.maskPromise ??= texture(maskUrl, false, false);
      p = Promise.all([texture(plateUrl(), true, true), this.maskPromise]).then(([colour, mask]) => {
        const { width, height } = colour.image as HTMLImageElement;
        return { colour, mask, crop: (PLATE_ASPECT * height) / width };
      });
      this.plates.set(middleOnly, p);
    }
    return p;
  }

  figure() {
    return (this.figurePromise ??= figureFile().then(decodeFigure));
  }

  figureLight() {
    return (this.figureLightPromise ??= texture(figureLightUrl, true, true));
  }
  crack() {
    return (this.crackPromise ??= texture(crackUrl, false, true));
  }
}

export const loading = new LoadingManager();
