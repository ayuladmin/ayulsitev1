/**
 * Graphics drivers finish a shader only when something is first drawn with it.
 * Left alone, that would freeze the opening, and later the first hold. So before the
 * land appears every shader is built side by side, and every part drawn out of sight.
 */
export class WarmUp {
  /** no frame is drawn until the shaders are built */
  built = false;
  /** while true, parts that normally wait for the awakening are drawn too */
  get everything() {
    return this.left > 0;
  }
  readonly done: Promise<void>;
  private left = 2;
  private finish!: () => void;

  constructor() {
    this.done = new Promise((resolve) => (this.finish = resolve));
  }

  /** Called after each drawn frame. */
  drawn() {
    if (this.left > 0 && --this.left === 0) this.finish();
  }
}
