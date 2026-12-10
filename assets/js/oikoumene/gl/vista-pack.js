// A surface vista (sim/terrain.js buildSurfaceVista) packed for the GPU: depth as R32F, colour with the material in
// alpha, normals biased by 128, both RGBA8. Pure, so the worker packs before posting (gl/surface.js uploads it).
// Rows of a vista uploaded per frame: three textures of 3072 columns, about 3.7 MB a band, 12 bands in all.
export const VISTA_BAND_ROWS = 100

export function packVista({ columns, rows, depths, colors, normals, material }) {
  const count = columns * rows
  const color = new Uint8Array(count * 4)
  const normal = new Uint8Array(count * 4)
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) {
      color[4 * i + channel] = colors[3 * i + channel]
      normal[4 * i + channel] = normals[3 * i + channel] + 128
    }
    color[4 * i + 3] = material[i]
    normal[4 * i + 3] = 255
  }
  return { depth: Float32Array.from(depths), color, normal }
}

