// The browser cannot read 16-bit PNG samples losslessly, so the handoff's
// 16-bit heightmap is re-encoded as 8-bit RGB: R = high byte, G = low byte, B = 0.
// Decode with sim/terrain.js decodeHeightmapRG: metres = (sample - 32768) / 2.
export function heightmapToRG(png16) {
  if (png16.bitDepth !== 16 || png16.colorType !== 0) throw new Error("expected 16-bit grayscale heightmap")
  const out = new Uint8Array(png16.width * png16.height * 3)
  for (let i = 0; i < png16.data.length; i++) {
    out[i * 3] = png16.data[i] >> 8
    out[i * 3 + 1] = png16.data[i] & 255
  }
  return { width: png16.width, height: png16.height, channels: 3, data: out }
}
