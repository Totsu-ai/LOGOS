import { world } from "./model.js";
import { FINGERPRINT } from "./totality.js";

// Use the production shader and an identical viewport for every sample.
export function verify(renderer) {
  const size = 72,
    gl = renderer.gl;
  if (renderer.lost) throw Error("描画の復旧後に検証してください。");
  function pixels(w) {
    renderer.draw(w, size, size);
    const bytes = new Uint8Array(size * size * 4);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    return bytes;
  }
  const reference = world();
  reference.time = 12.5;
  const first = pixels(reference);
  const other = world(2);
  other.time = -8;
  const changed = pixels(other),
    repeated = pixels(reference);
  return {
    fingerprint: FINGERPRINT,
    identical: first.every((v, i) => v === repeated[i]),
    different: first.some((v, i) => v !== changed[i]),
    pixels: size * size,
  };
}
