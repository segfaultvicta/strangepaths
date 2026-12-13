// A small reader for the single-band elevation GeoTIFFs the massif bake starts from (scripts/lib/massif-bake.mjs): classic
// little-endian TIFF, tiled or stripped, uncompressed, deflate or LZW-free, 32-bit float or 16-bit int samples, with
// predictor 1, 2 or 3 (floating point). Enough for the Copernicus DEM tiles; not a general TIFF reader.
import { inflateSync } from "node:zlib"

const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 11: 4, 12: 8, 16: 8 }

// { width, height, data (Float32Array, row by row, north first), transform: { originX, originY, scaleX, scaleY } }.
export function readGeoTIFF(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  if (view.getUint16(0) !== 0x4949 || view.getUint16(2, true) !== 42) throw new Error("expected a little-endian classic TIFF")
  const ifd = view.getUint32(4, true), count = view.getUint16(ifd, true), tags = {}
  for (let k = 0; k < count; k++) {
    const at = ifd + 2 + k * 12, tag = view.getUint16(at, true), type = view.getUint16(at + 2, true), n = view.getUint32(at + 4, true)
    const bytes = TYPE_SIZE[type] * n, where = bytes <= 4 ? at + 8 : view.getUint32(at + 8, true)
    const values = []
    for (let i = 0; i < n; i++) {
      const p = where + i * TYPE_SIZE[type]
      values.push(type === 3 ? view.getUint16(p, true) : type === 4 ? view.getUint32(p, true) : type === 12 ? view.getFloat64(p, true)
        : type === 16 ? Number(view.getBigUint64(p, true)) : view.getUint8(p))
    }
    tags[tag] = values
  }
  const width = tags[256][0], height = tags[257][0], bits = tags[258]?.[0] ?? 8, compression = tags[259]?.[0] ?? 1
  const predictor = tags[317]?.[0] ?? 1, format = tags[339]?.[0] ?? 1
  if (compression !== 1 && compression !== 8 && compression !== 32946) throw new Error(`unsupported compression ${compression}`)
  const tiled = 322 in tags
  const blockW = tiled ? tags[322][0] : width, blockH = tiled ? tags[323][0] : (tags[278]?.[0] ?? height)
  const offsets = tiled ? tags[324] : tags[273], counts = tiled ? tags[325] : tags[279]
  const across = Math.ceil(width / blockW), bytesPer = bits / 8
  const data = new Float32Array(width * height)
  offsets.forEach((offset, b) => {
    let raw = buffer.subarray(offset, offset + counts[b])
    if (compression !== 1) raw = inflateSync(raw)
    const block = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)
    const bx = (b % across) * blockW, by = Math.floor(b / across) * blockH
    const rowBytes = blockW * bytesPer
    for (let r = 0; r < blockH; r++) {
      const row = block.subarray(r * rowBytes, (r + 1) * rowBytes)
      if (row.length < rowBytes) break
      let samples
      if (predictor === 3) {
        // Floating point: bytes differenced along the row, then stored most significant byte plane first.
        for (let i = 1; i < rowBytes; i++) row[i] = (row[i] + row[i - 1]) & 255
        samples = new Float32Array(blockW)
        const word = new DataView(new ArrayBuffer(4))
        for (let i = 0; i < blockW; i++) {
          for (let k = 0; k < bytesPer; k++) word.setUint8(k, row[k * blockW + i])
          samples[i] = word.getFloat32(0, false)
        }
      } else {
        const rv = new DataView(row.buffer, row.byteOffset, row.byteLength)
        samples = new Float32Array(blockW)
        for (let i = 0; i < blockW; i++) samples[i] = bits === 32 ? (format === 3 ? rv.getFloat32(i * 4, true) : rv.getInt32(i * 4, true))
          : bits === 16 ? (format === 2 ? rv.getInt16(i * 2, true) : rv.getUint16(i * 2, true)) : rv.getUint8(i)
        if (predictor === 2) for (let i = 1; i < blockW; i++) samples[i] += samples[i - 1]
      }
      const y = by + r
      if (y >= height) break
      for (let i = 0; i < blockW && bx + i < width; i++) data[y * width + bx + i] = samples[i]
    }
  })
  // ModelPixelScale (33550) and ModelTiepoint (33922): degrees per pixel, and the top-left corner.
  const scale = tags[33550], tie = tags[33922]
  const transform = scale && tie ? { originX: tie[3] - tie[0] * scale[0], originY: tie[4] + tie[1] * scale[1], scaleX: scale[0], scaleY: scale[1] } : null
  return { width, height, data, transform }
}
