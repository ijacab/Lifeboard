// Runs the pixel-art pass off the main thread, so the page stays responsive while it works.
import { pixelate, type PixelOptions } from "./pixelate";

export interface PixelJob {
  id: number;
  data: Uint8ClampedArray;
  w: number;
  h: number;
  options: PixelOptions;
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<PixelJob>) => void) | null; postMessage: (msg: unknown, transfer?: Transferable[]) => void };

scope.onmessage = (e) => {
  const { id, data, w, h, options } = e.data;
  try {
    const r = pixelate(data, w, h, options);
    scope.postMessage({ id, ...r }, [r.out.buffer]);
  } catch (err) {
    scope.postMessage({ id, error: String(err) });
  }
};
