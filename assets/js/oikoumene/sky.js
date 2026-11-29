import { spinLean } from "./sim/core.js"

const leanCos = Math.cos(spinLean), leanSin = Math.sin(spinLean)

// The celestial frame is fixed to the moon's orbit frame by the 2° spin lean alone
// (the handoff's fromBody without the daily spin), so +Z is the spin axis at all times
// and Auxanyr stays over Telesterion.
export const celestialToOrbit = ([x, y, z]) => [leanCos * x + leanSin * z, y, -leanSin * x + leanCos * z]

export const starLocal = (direction, frame, location) =>
  location.local(frame.toBody(celestialToOrbit(direction)))

const recordBytes = 16

// Format per bake (sky-bake.mjs step 9): f32 x, y, z @0/4/8 (LE), u8 radius*100 @12,
// u8 (paletteIndex << 5) | q @13, u16 zero @14. intensity = 0.25 + 0.75 * q / 31.
export function decodeBackground(arrayBuffer, palette) {
  if (arrayBuffer.byteLength % recordBytes !== 0) {
    throw new Error(`decodeBackground: byte length ${arrayBuffer.byteLength} is not a multiple of ${recordBytes}`)
  }
  const view = new DataView(arrayBuffer)
  const count = arrayBuffer.byteLength / recordBytes
  const positions = new Float32Array(3 * count)
  const radii = new Float32Array(count)
  const colours = new Float32Array(3 * count)
  const intensities = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const offset = i * recordBytes
    positions[3 * i] = view.getFloat32(offset, true)
    positions[3 * i + 1] = view.getFloat32(offset + 4, true)
    positions[3 * i + 2] = view.getFloat32(offset + 8, true)
    radii[i] = view.getUint8(offset + 12) / 100
    const packed = view.getUint8(offset + 13)
    const paletteIndex = packed >> 5
    const q = packed & 31
    const colour = palette[paletteIndex]
    if (colour === undefined) {
      throw new Error(`decodeBackground: record ${i} uses palette index ${paletteIndex}, but the palette has ${palette.length} entries`)
    }
    colours[3 * i] = colour[0]
    colours[3 * i + 1] = colour[1]
    colours[3 * i + 2] = colour[2]
    intensities[i] = 0.25 + (0.75 * q) / 31
  }
  return { count, positions, radii, colours, intensities }
}

async function fetchOk(url, type) {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Failed to load " + url)
  return type === "json" ? response.json() : response.arrayBuffer()
}

export async function loadSky({ skyUrl, backgroundUrl }) {
  const [sky, background] = await Promise.all([
    fetchOk(skyUrl, "json"),
    fetchOk(backgroundUrl, "buffer"),
  ])
  return { sky, background }
}
