// Sky overlay: a 2D canvas over the surface view, pure CPU, so it draws without WebGL. It draws nothing at present:
// the Telesterion flowers moved to WebGL (gl/flowers.js), and the Alsos Machedatos's flat trees were replaced by the
// canopy drawn in the scene shader (2026-11-30, gl/surface.js forestCanopy). Kept for any future 2D overlay.
// Constellation figure lines and names are deliberately not drawn (both removed at the user's request,
// 2026-11-29); the sky shows the stars alone.
export function createOverlay() {
  function draw(ctx, view) {
    // Nothing is drawn here at present (see the header).
    void ctx
    void view
  }

  function destroy() {}

  return { draw, destroy }
}
