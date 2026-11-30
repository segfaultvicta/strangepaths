// The giant's cloud maps, baked offline (they used to be built in the browser's worker on every page load).
// Colour: CLOUD_BAKE_SCALE times the runtime size, each texel the average of CLOUD_BAKE_SAMPLES² points over it, so
// the recipe's sub-texel detail (the bands' grains, the storms' fine eddies) becomes smooth texture, not speckle.
// Lightning: the runtime size, one sample per texel centre (its owner channel is a storm index), the three strike
// variants stacked top to bottom in one image. gl/surface.js and sim/weather.js cloudFromImages read them back.
import { buildCloudMap, CLOUD_MAP_WIDTH, CLOUD_MAP_HEIGHT } from "../../js/oikoumene/sim/weather.js"

export const CLOUD_BAKE_SCALE = 2
export const CLOUD_BAKE_SAMPLES = 4

export function bakeClouds({ scale = CLOUD_BAKE_SCALE, samples = CLOUD_BAKE_SAMPLES } = {}) {
  const colour = buildCloudMap({ width: CLOUD_MAP_WIDTH * scale, height: CLOUD_MAP_HEIGHT * scale, samples, lightning: false })
  const strikes = buildCloudMap({ width: CLOUD_MAP_WIDTH, height: CLOUD_MAP_HEIGHT, samples: 1, lightning: true })
  const plane = CLOUD_MAP_WIDTH * CLOUD_MAP_HEIGHT * 3
  const stacked = new Uint8Array(plane * strikes.lightningMaps.length)
  strikes.lightningMaps.forEach((map, variant) => stacked.set(map, variant * plane))
  return {
    color: { width: colour.width, height: colour.height, channels: 3, data: colour.color },
    lightning: { width: CLOUD_MAP_WIDTH, height: CLOUD_MAP_HEIGHT * strikes.lightningMaps.length, channels: 3, data: stacked },
  }
}
