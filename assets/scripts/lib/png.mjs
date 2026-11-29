// Minimal PNG reader/writer for offline bake scripts. Node built-ins only.
import { inflateSync, deflateSync, crc32 } from "node:zlib";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CHANNELS = { 0: 1, 2: 3, 6: 4 };

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

function unfilter(raw, width, height, bytesPerRow, bpp) {
  const out = new Uint8Array(bytesPerRow * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (bytesPerRow + 1)];
    const src = y * (bytesPerRow + 1) + 1;
    const row = y * bytesPerRow;
    const prev = row - bytesPerRow;
    for (let x = 0; x < bytesPerRow; x++) {
      const v = raw[src + x];
      const a = x >= bpp ? out[row + x - bpp] : 0;
      const b = y > 0 ? out[prev + x] : 0;
      const c = x >= bpp && y > 0 ? out[prev + x - bpp] : 0;
      let r;
      switch (filter) {
        case 0: r = v; break;
        case 1: r = v + a; break;
        case 2: r = v + b; break;
        case 3: r = v + ((a + b) >> 1); break;
        case 4: r = v + paeth(a, b, c); break;
        default: throw new Error(`PNG: unknown filter type ${filter} on row ${y}`);
      }
      out[row + x] = r & 255;
    }
  }
  return out;
}

export function readPNG(buffer) {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error("PNG: bad signature");
  }
  let pos = 8;
  let header = null;
  const idat = [];
  let sawEnd = false;
  while (pos + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString("latin1", pos + 4, pos + 8);
    if (pos + 12 + length > buffer.length) {
      throw new Error(`PNG: truncated ${type} chunk at offset ${pos}`);
    }
    const data = buffer.subarray(pos + 8, pos + 8 + length);
    pos += 12 + length;
    if (type === "IHDR") {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        compression: data[10],
        filter: data[11],
        interlace: data[12],
      };
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      sawEnd = true;
      break;
    }
  }
  if (!header) throw new Error("PNG: missing IHDR");
  if (!sawEnd) throw new Error("PNG: missing IEND");
  const { width, height, bitDepth, colorType, compression, filter, interlace } = header;
  if (!(colorType in CHANNELS)) throw new Error(`PNG: unsupported colour type ${colorType}`);
  const channels = CHANNELS[colorType];
  const validDepth = colorType === 0 ? bitDepth === 8 || bitDepth === 16 : bitDepth === 8;
  if (!validDepth) throw new Error(`PNG: unsupported bit depth ${bitDepth} for colour type ${colorType}`);
  if (interlace !== 0) throw new Error("PNG: interlaced images are not supported");
  if (compression !== 0 || filter !== 0) throw new Error("PNG: unsupported compression or filter method");

  const bytesPerSample = bitDepth / 8;
  const bytesPerRow = width * channels * bytesPerSample;
  const bpp = channels * bytesPerSample;
  const raw = inflateSync(Buffer.concat(idat));
  const expectedRaw = (bytesPerRow + 1) * height;
  if (raw.length !== expectedRaw) {
    throw new Error(`PNG: decompressed image data is ${raw.length} bytes, expected ${expectedRaw}`);
  }
  const bytes = unfilter(raw, width, height, bytesPerRow, bpp);

  let data;
  if (bitDepth === 8) {
    data = bytes;
  } else {
    data = new Uint16Array(width * height * channels);
    for (let i = 0; i < data.length; i++) data[i] = (bytes[i * 2] << 8) | bytes[i * 2 + 1];
  }
  return { width, height, bitDepth, colorType, channels, data };
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "latin1");
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  typeBuf.copy(head, 4);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(data, crc32(typeBuf)) >>> 0, 0);
  return Buffer.concat([head, data, tail]);
}

export function writePNG({ width, height, channels, data }) {
  if (channels !== 3 && channels !== 4) throw new Error("PNG: writePNG supports 3 or 4 channels");
  if (data.length !== width * height * channels) throw new Error("PNG: data length does not match dimensions");
  const rowBytes = width * channels;
  const raw = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    const dst = y * (rowBytes + 1);
    raw[dst] = 0;
    for (let x = 0; x < rowBytes; x++) raw[dst + 1 + x] = data[y * rowBytes + x];
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 3 ? 2 : 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
