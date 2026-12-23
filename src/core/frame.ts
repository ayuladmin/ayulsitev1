/** DOM parts that follow the animation register here and are written once per frame. */
type Fn = (dt: number) => void;
const listeners = new Set<Fn>();
export const onFrame = (fn: Fn) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const emitFrame = (dt: number) => listeners.forEach((fn) => fn(dt));
