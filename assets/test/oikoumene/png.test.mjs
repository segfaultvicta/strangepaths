import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync, crc32 } from "node:zlib";
import { readPNG, writePNG } from "../../scripts/lib/png.mjs";
import { heightmapToRG } from "../../scripts/lib/maps-bake.mjs";
import { decodeHeightmapRG, theoriaHeight } from "../../js/oikoumene/sim/terrain.js";

const repo = new URL("../../../", import.meta.url);
const heightmapPath = fileURLToPath(new URL("docs/reference/oikoumene/assets/oikoumene-heightmap.png", repo));
const surfacePath = fileURLToPath(new URL("docs/reference/oikoumene/assets/oikoumene-surface-colors.png", repo));

const sample = (width, height, channels) => {
  const data = new Uint8Array(width * height * channels);
  for (let i = 0; i < data.length; i++) data[i] = (i * 37 + 11) & 255;
  return { width, height, channels, data };
};

test("RGB image survives writePNG -> readPNG unchanged", () => {
  const img = sample(7, 5, 3);
  const back = readPNG(writePNG(img));
  assert.equal(back.width, 7);
  assert.equal(back.height, 5);
  assert.equal(back.bitDepth, 8);
  assert.equal(back.colorType, 2);
  assert.equal(back.channels, 3);
  assert.deepEqual(Array.from(back.data), Array.from(img.data));
});

test("RGBA image survives writePNG -> readPNG unchanged", () => {
  const img = sample(7, 5, 4);
  const back = readPNG(writePNG(img));
  assert.equal(back.colorType, 6);
  assert.equal(back.channels, 4);
  assert.deepEqual(Array.from(back.data), Array.from(img.data));
});

test("writePNG is deterministic for identical input", () => {
  const a = writePNG(sample(7, 5, 4));
  const b = writePNG(sample(7, 5, 4));
  assert.ok(a.equals(b));
});

test("readPNG rejects a non-PNG buffer", () => {
  assert.throws(() => readPNG(Buffer.from("not a png at all")), /signature|PNG/i);
});

// Hand-built PNG so a test can control the IDAT payload exactly.
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const chunkBytes = (type, data) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(data, crc32(Buffer.from(type, "latin1"))) >>> 0, 0);
  return Buffer.concat([head, data, tail]);
};
const pngWithImageData = (width, height, raw) => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    SIGNATURE,
    chunkBytes("IHDR", ihdr),
    chunkBytes("IDAT", deflateSync(raw)),
    chunkBytes("IEND", Buffer.alloc(0)),
  ]);
};

test("readPNG rejects a chunk whose declared length runs past the end of the file", () => {
  const whole = writePNG(sample(7, 5, 3));
  const idatStart = whole.indexOf("IDAT") - 4;
  const truncated = whole.subarray(0, idatStart + 8 + 2); // only two bytes of IDAT payload survive
  assert.throws(() => readPNG(truncated), /truncated IDAT chunk at offset/);
});

test("readPNG rejects image data that inflates to fewer bytes than the header implies", () => {
  const width = 4, height = 3, channels = 3;
  const rowBytes = width * channels;
  const full = pngWithImageData(width, height, Buffer.alloc((rowBytes + 1) * height));
  assert.equal(readPNG(full).height, height); // control: the complete payload reads fine
  const short = pngWithImageData(width, height, Buffer.alloc((rowBytes + 1) * (height - 1)));
  assert.throws(
    () => readPNG(short),
    new RegExp(`decompressed image data is ${(rowBytes + 1) * (height - 1)} bytes, expected ${(rowBytes + 1) * height}`),
  );
});

test("readPNG reads the reference heightmap as 16-bit grayscale", () => {
  const png = readPNG(readFileSync(heightmapPath));
  assert.equal(png.width, 1440);
  assert.equal(png.height, 720);
  assert.equal(png.bitDepth, 16);
  assert.equal(png.colorType, 0);
});

test("readPNG reads the reference surface colours as RGBA", () => {
  const png = readPNG(readFileSync(surfacePath));
  assert.equal(png.width, 1440);
  assert.equal(png.height, 720);
  assert.equal(png.colorType, 6);
});

test("heightmapToRG round-trips the real heightmap to (sample - 32768) / 2 at every cell", () => {
  const src = readPNG(readFileSync(heightmapPath));
  const rg = readPNG(writePNG(heightmapToRG(src)));
  assert.equal(rg.channels, 3);
  const elevation = decodeHeightmapRG(rg.data, 1440, 720, 3);
  assert.equal(elevation.length, src.data.length);
  for (let i = 0; i < elevation.length; i++) {
    if (elevation[i] !== (src.data[i] - 32768) / 2) {
      assert.fail(`cell ${i}: got ${elevation[i]}, want ${(src.data[i] - 32768) / 2}`);
    }
  }
  assert.equal(theoriaHeight({ width: 1440, height: 720, elevation }), 8360);
});
