import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createFlowers, flowerInstances, petalShape, NIGHT_FLOOR, DAY_FLOOR, PASS_PETALS, PASS_POOL, PASS_STEM, MAX_PETAL_PX,
  MODE_GLOW, MODE_PIGMENT,
  DOT_PX_LOW, DOT_PX_HIGH, OCCLUSION_FEATHER_KM,
} from "../../js/oikoumene/gl/flowers.js";
import { createSurface } from "../../js/oikoumene/gl/surface.js";
import { FLOWER_MIN_ASPECT, KIND } from "../../js/oikoumene/sim/flowers.js";

// A WebGL2 stand-in that records every call. Uppercase names are enumerants with distinct values. Shader sources
// are kept so a test can read what was compiled. Programs fail to link when the joined sources contain failLink,
// and createBuffer can be made to throw.
function fakeGL({ failLink = null, failBuffer = false } = {}) {
  const calls = [];
  const constants = new Map();
  const sources = new Map();
  const shadersOf = new Map();
  const methods = {
    createShader: () => ({}),
    shaderSource: (shader, source) => { sources.set(shader, source); },
    createProgram: () => { const program = {}; shadersOf.set(program, []); return program; },
    attachShader: (program, shader) => { shadersOf.get(program).push(shader); },
    getShaderParameter: () => true,
    getShaderInfoLog: () => "",
    getProgramParameter: program => {
      const source = shadersOf.get(program).map(shader => sources.get(shader)).join("\n");
      return !(failLink !== null && source.includes(failLink));
    },
    getProgramInfoLog: () => "link failed",
    getUniformLocation: (_program, name) => ({ name }),
    createBuffer: () => {
      if (failBuffer) throw new Error("buffer failed");
      return {};
    },
  };
  const gl = new Proxy({}, {
    get(_target, name) {
      if (typeof name !== "string") return undefined;
      if (Object.hasOwn(methods, name)) return (...args) => { calls.push([name, ...args]); return methods[name](...args); };
      if (/^[A-Z][A-Z0-9_]*$/.test(name)) {
        if (!constants.has(name)) constants.set(name, constants.size + 1);
        return constants.get(name);
      }
      return (...args) => { calls.push([name, ...args]); return name.startsWith("create") ? {} : undefined; };
    },
  });
  const shaders = () => [...sources.values()];
  return { gl, calls, shaders };
}

const sceneVista = { texture: { id: "depth" }, size: [1536, 596], rowScale: 297.5 };
const noVista = { texture: { id: "placeholder" }, size: [1, 1], rowScale: 0 };

const meadow = {
  count: 2,
  flowers: [
    { position: [.01, .02, .0015], base: .0002, range: .0224, size: .0004, color: [255, 0, 128], phase: 1.5, petals: 5, crowd: 4 },
    { position: [-.03, .01, .002], base: 0, range: .0316, size: .0002, color: [0, 255, 0], phase: 0, petals: 7, crowd: 1 },
  ],
};

const frame = { forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1], plane: .5, pixel: .001, aspect: 1.5, day: 0, seconds: 3 };
const drawArgs = (overrides = {}) => ({ site: "pole", floralNight: 1, ...frame, ...overrides });

// The pass set before each instanced draw, in call order.
function passesDrawn(calls) {
  const passes = [];
  let pass = null;
  for (const call of calls) {
    if (call[0] === "uniform1i" && call[1]?.name === "uPass") pass = call[2];
    if (call[0] === "drawArraysInstanced") passes.push(pass);
  }
  return passes;
}

const close = (actual, expected, tolerance = 1e-7) =>
  actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < tolerance, `${i}: ${v} vs ${expected[i]}`));

test("flowerInstances() packs twelve floats per flower: centre, base, size, colour in 0–1, phase, petals, crowd, kind", () => {
  const data = flowerInstances({ ...meadow, flowers: [meadow.flowers[0], { ...meadow.flowers[1], kind: KIND.VEILBELL }] });
  assert.ok(data instanceof Float32Array);
  assert.equal(data.length, 2 * 12);
  close(Array.from(data.slice(0, 12)), [.01, .02, .0015, .0002, .0004, 1, 0, 128 / 255, 1.5, 5, 4, KIND.LANTERN]);
  close(Array.from(data.slice(12, 24)), [-.03, .01, .002, 0, .0002, 0, 1, 0, 0, 7, 1, KIND.VEILBELL]);
});

test("the instance stride covers every attribute: the kind ends exactly at the 48-byte stride", () => {
  const { gl, calls } = fakeGL();
  createFlowers(gl, { vistaDepth: () => sceneVista });
  const pointers = calls.filter(([name]) => name === "vertexAttribPointer").map(([, index, , , , stride, offset]) => ({ index, stride, offset }));
  assert.equal(pointers.filter(p => p.index >= 1).length, 8);
  for (const { stride } of pointers.filter(p => p.index >= 1)) assert.equal(stride, 48);
  assert.equal(pointers.find(p => p.index === 8).offset, 44);
});

test("by day draw() draws stems then buds in pigment, alpha-blended; at twilight the glow follows on top", () => {
  const { gl, calls } = fakeGL();
  const flowers = createFlowers(gl, { vistaDepth: () => sceneVista });
  flowers.setMeadow(meadow);
  calls.length = 0;
  flowers.draw(drawArgs({ floralNight: 0, day: .8 }));
  assert.deepEqual(passesDrawn(calls), [PASS_STEM, PASS_PETALS]);
  assert.ok(calls.some(([name, location, value]) => name === "uniform1i" && location.name === "uMode" && value === MODE_PIGMENT));
  assert.ok(!calls.some(([name, src, dst]) => name === "blendFunc" && src === gl.ONE && dst === gl.ONE), "no additive glow by day");
  calls.length = 0;
  flowers.draw(drawArgs({ floralNight: .3, day: .3 }));
  assert.deepEqual(passesDrawn(calls), [PASS_STEM, PASS_PETALS, PASS_POOL, PASS_STEM, PASS_PETALS]);
  calls.length = 0;
  flowers.draw(drawArgs({ floralNight: 0, day: DAY_FLOOR }));
  assert.equal(passesDrawn(calls).length, 0, "nothing at the day floor with no night");
});

test("draw() at night draws the pools, the stems, then the heads, each as one instanced strip, additively", () => {
  const { gl, calls } = fakeGL();
  const flowers = createFlowers(gl, { vistaDepth: () => sceneVista });
  flowers.setMeadow(meadow);
  calls.length = 0;
  flowers.draw(drawArgs());
  assert.deepEqual(passesDrawn(calls), [PASS_POOL, PASS_STEM, PASS_PETALS]);
  assert.ok(calls.some(([name, location, value]) => name === "uniform1i" && location.name === "uMode" && value === MODE_GLOW));
  for (const draw of calls.filter(([name]) => name === "drawArraysInstanced")) {
    assert.deepEqual(draw.slice(1), [gl.TRIANGLE_STRIP, 0, 4, 2], "four corners per flower, two flowers");
  }
  const blend = calls.findIndex(([name, src, dst]) => name === "blendFunc" && src === gl.ONE && dst === gl.ONE);
  assert.ok(blend >= 0 && blend < calls.findIndex(([name]) => name === "drawArraysInstanced"), "additive blending is set before the draws");
  const restore = calls.findLastIndex(([name, src, dst]) => name === "blendFunc" && src === gl.ONE && dst === gl.ONE_MINUS_SRC_ALPHA);
  assert.ok(restore > calls.findLastIndex(([name]) => name === "drawArraysInstanced"), "the scene's blend state is restored after the draws");
  assert.ok(calls.some(([name, location, value]) => name === "uniform1f" && location.name === "uNight" && value === 1));
  assert.ok(calls.some(([name, location, value]) => name === "uniform1f" && location.name === "uSeconds" && value === 3));
});

test("the instance attributes are per-instance (divisor 1) for locations 1 to 8, and the corners are per-vertex", () => {
  const { gl, calls } = fakeGL();
  createFlowers(gl, { vistaDepth: () => sceneVista });
  const divisors = calls.filter(([name]) => name === "vertexAttribDivisor").map(([, index, divisor]) => [index, divisor]);
  assert.deepEqual(divisors, [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1]]);
});

test("draw() draws nothing unless the site is the pole, the night is strong enough, and a meadow is set", () => {
  const { gl, calls } = fakeGL();
  const flowers = createFlowers(gl, { vistaDepth: () => sceneVista });
  const drawn = () => calls.some(([name]) => name === "drawArraysInstanced");
  flowers.setMeadow(meadow);
  calls.length = 0;
  flowers.draw(drawArgs({ site: "near" }));
  assert.equal(drawn(), false, "not at the pole");
  flowers.draw(drawArgs({ floralNight: NIGHT_FLOOR }));
  assert.equal(drawn(), false, "not at night enough");
  flowers.draw(drawArgs({ floralNight: 0 }));
  assert.equal(drawn(), false, "daylight");
  flowers.draw(drawArgs({ floralNight: NIGHT_FLOOR + .001 }));
  assert.equal(drawn(), true, "just above the floor draws");
  calls.length = 0;
  flowers.setMeadow(null);
  flowers.draw(drawArgs());
  assert.equal(drawn(), false, "no meadow, nothing to draw");
});

test("draw() binds the vista depth texture only, and passes its lookup size and row scale", () => {
  const { gl, calls } = fakeGL();
  const flowers = createFlowers(gl, { vistaDepth: () => noVista });
  flowers.setMeadow(meadow);
  calls.length = 0;
  flowers.draw(drawArgs());
  assert.ok(calls.some(([name, , texture]) => name === "bindTexture" && texture?.id === "placeholder"));
  assert.ok(calls.some(([name, location, x, y]) => name === "uniform2i" && location.name === "uVistaSize" && x === 1 && y === 1));
  assert.ok(calls.some(([name, location, value]) => name === "uniform1f" && location.name === "uVistaRowScale" && value === 0));
  assert.equal(calls.some(([name, unit]) => name === "activeTexture" && unit === gl.TEXTURE1), false, "no second texture unit");
});

test("the depth sampler is on texture unit 0, set at build", () => {
  const { gl, calls } = fakeGL();
  createFlowers(gl, { vistaDepth: () => noVista });
  const samplerOf = name => calls.filter(([call, location]) => call === "uniform1i" && location?.name === name).map(c => c[2]);
  assert.deepEqual(samplerOf("uVistaDepth"), [0]);
});

test("occlusion is per flower in the vertex shader, feathered over a depth band; the fragment shader discards hidden flowers", () => {
  const { gl, shaders } = fakeGL();
  createFlowers(gl, { vistaDepth: () => sceneVista });
  const fragment = shaders().find(source => source.includes("HALO_GAIN"));
  const vertex = shaders().find(source => source.includes("aQuadCorner"));
  assert.ok(fragment && vertex, "both flower shaders compiled");
  assert.ok(vertex.includes("ivec2 vistaTexel(vec3 r)"), "the shared vista lookup is in the vertex shader");
  assert.ok(vertex.includes("float gap = baseRange - terrain - OCCLUSION_TOLERANCE;"), "occlusion measures the gap along the base ray");
  assert.ok(vertex.includes("vVisible = terrain > 0. ? 1. - smoothstep(0., OCCLUSION_FEATHER, gap) : 1.;"), "the hide feathers over a band");
  assert.ok(fragment.includes("if (vVisible <= 0.) discard;"), "hidden flowers are discarded");
  assert.ok(!fragment.includes("uVistaDepth"), "the fragment shader reads no vista texture");
  assert.ok(OCCLUSION_FEATHER_KM > 0 && OCCLUSION_FEATHER_KM <= .003);
});

test("the petal is a screen-space ellipse: squashed by the clamped sine of the depression, with its minor axis along the projected up", () => {
  const { gl, shaders } = fakeGL();
  createFlowers(gl, { vistaDepth: () => sceneVista });
  const vertex = shaders().find(source => source.includes("aQuadCorner"));
  assert.ok(vertex.includes("clamp(-aCenter.z / max(length(aCenter), NEAR_KM), FLOWER_MIN_ASPECT, 1.)"), "the squash is the clamped sine of the depression");
  assert.ok(vertex.includes("vec2 minorDir = vec2(uRight.z, uUp.z);"), "the minor axis is the screen projection of local up");
  assert.ok(vertex.includes("vec2 ellipsePx = majorDir * (aQuadCorner.x * majorPx) + minorDir * (aQuadCorner.y * minorPx);"), "the quad is built in pixels");
  assert.ok(vertex.includes("float petalPx = min(headSize / (depth * uPixel),") && vertex.includes(": MAX_PETAL_PX);"), "the radius is in device pixels (capped), so DPR counts once");
  assert.ok(vertex.includes("vKind == VEILBELL || vKind == ECLIPSE || vKind == SINGULAR ? 1. :"), "veilbells, eclipse-blooms and the singular bloom stand upright, unsquashed");
  assert.ok(!vertex.includes("tilt") && !vertex.includes("aTilt") && !vertex.includes("screenAspect"), "no tilt or parallelogram aspect remains");
});

test("a petal blends into a round dot only below DOT_PX_HIGH device pixels, and pools are ground-flat", () => {
  const { gl, shaders } = fakeGL();
  createFlowers(gl, { vistaDepth: () => sceneVista });
  const vertex = shaders().find(source => source.includes("aQuadCorner"));
  assert.ok(vertex.includes("vDot = 1. - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, petalPx);"), "the dot blend is by the petal's pixel radius");
  assert.ok(vertex.includes("vec3 axisA = vec3(-horizontal.y, horizontal.x, 0.);"), "the pool quad lies on the ground");
  assert.ok(!vertex.includes("FAR_DOT") && !vertex.includes("screenAspect") && !vertex.includes("aspectDot"), "no distance or aspect dot rule remains");
  assert.ok(DOT_PX_LOW < DOT_PX_HIGH && DOT_PX_HIGH <= 3.5, "the dot band sits at about 2–3 pixels");
});

test("the fragment shader weights the bloom, halo, centre, petals and pool by their crowd exponents, and saturates the colour", () => {
  const { gl, shaders } = fakeGL();
  createFlowers(gl, { vistaDepth: () => sceneVista });
  const fragment = shaders().find(source => source.includes("HALO_GAIN"));
  assert.ok(fragment.includes("pow(vCrowd, -HALO_EXPONENT)"), "the wide halo uses the halo exponent (the strongest)");
  assert.ok(fragment.includes("pow(vCrowd, -BLOOM_EXPONENT)"), "the tight bloom has its own exponent");
  assert.ok(fragment.includes("pow(vCrowd, -CENTRE_EXPONENT)"), "the centre has its own exponent");
  assert.ok(fragment.includes("pow(vCrowd, -PETAL_EXPONENT)"), "the petals use the petal exponent");
  assert.ok(fragment.includes("pow(vCrowd, -POOL_EXPONENT)"), "the pool uses the pool exponent");
  assert.ok(fragment.includes("vec3 vivid = clamp(vec3(lum) + (vColor - vec3(lum)) * SATURATION, 0., 1.);"), "the colour is pushed from its grey");
  assert.ok(fragment.includes("exp(-r * r * BLOOM_FALLOFF)") && fragment.includes("exp(-r * r * CENTRE_FALLOFF)"), "a tight bloom and a small centre");
});

test("the flower shaders contain no water, reflection or vista colour term", () => {
  const { gl, shaders } = fakeGL();
  createFlowers(gl, { vistaDepth: () => sceneVista });
  for (const source of shaders().filter(s => s.includes("aQuadCorner") || s.includes("HALO_GAIN"))) {
    assert.ok(!source.includes("uVistaColor") && !source.includes("MATERIAL_WATER") && !source.includes("REFLECTION"));
  }
});

test("destroy() deletes the program, both buffers and the vertex array", () => {
  const { gl, calls } = fakeGL();
  const flowers = createFlowers(gl, { vistaDepth: () => sceneVista });
  calls.length = 0;
  flowers.destroy();
  const names = calls.map(c => c[0]);
  assert.equal(names.filter(name => name === "deleteBuffer").length, 2);
  assert.ok(names.includes("deleteVertexArray"));
  assert.ok(names.includes("deleteProgram"));
});

test("createFlowers() throws on a link failure and builds no buffer", () => {
  const { gl, calls } = fakeGL({ failLink: "aQuadCorner" });
  assert.throws(() => createFlowers(gl, { vistaDepth: () => sceneVista }), /link failed/);
  assert.ok(calls.some(([name]) => name === "deleteProgram"), "the program is released");
  assert.ok(!calls.some(([name]) => name === "createBuffer"), "nothing past the failed link is built");
});

test("createFlowers() releases its program when a buffer cannot be created, then throws", () => {
  const { gl, calls } = fakeGL({ failBuffer: true });
  assert.throws(() => createFlowers(gl, { vistaDepth: () => sceneVista }), /buffer failed/);
  assert.ok(calls.some(([name]) => name === "deleteProgram"));
});

test("the scene's vista state is depth, size and row scale only, and the scene has no flower light term", () => {
  const { gl, shaders } = fakeGL();
  const scene = createSurface(gl);
  const state = scene.vistaState();
  assert.ok(state.texture && state.size && state.rowScale !== undefined, "depth, size and row scale");
  assert.equal(state.color, undefined, "no colour texture is exposed");
  assert.equal(scene.setFlowerLight, undefined, "the scene has no vista-space flower light");
  const sceneFragment = shaders().find(source => source.includes("drakonSurface(n, limb, "));
  assert.ok(!sceneFragment.includes("uFlowerLight") && !sceneFragment.includes("uFlowerLit"));
  assert.ok(!sceneFragment.includes("FLOWER_"));
});

test("petalShape(): a flower close to the eye is capped at MAX_PETAL_PX, not left to fill the screen", () => {
  const close = petalShape({ centre: [0, .001, -.001], size: .0004, pixel: PIXEL, ...level });
  assert.equal(close.petalPx, MAX_PETAL_PX);
});

test("the passes and modes are distinct constants", () => {
  assert.deepEqual([PASS_PETALS, PASS_POOL, PASS_STEM], [0, 1, 2]);
  assert.notEqual(MODE_GLOW, MODE_PIGMENT);
});

// The pure petalShape() mirrors the vertex maths. A camera looking along +y, level, Z up, 1 m above the ground.
const level = { forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1] };
const PIXEL = .002;

test("petalShape(): a flower straight below the eye is round, and a distant one squashes to FLOWER_MIN_ASPECT at most", () => {
  const below = petalShape({ centre: [0, .001, -.1], size: .0004, pixel: PIXEL, ...level });
  assert.ok(Math.abs(below.squash - 1) < 1e-4, "almost straight below: round");
  for (let z = -.5; z <= .5; z += .05) {
    const shape = petalShape({ centre: [0, .3, z * .3], size: .0004, pixel: PIXEL, ...level });
    assert.ok(shape.squash >= FLOWER_MIN_ASPECT - 1e-12 && shape.squash <= 1, `squash ${shape.squash} stays in [min, 1]`);
  }
  const level0 = petalShape({ centre: [0, .3, 0], size: .0004, pixel: PIXEL, ...level });
  assert.equal(level0.squash, FLOWER_MIN_ASPECT, "level with the eye: the least squash, never a sliver");
});

test("petalShape(): the minor axis follows the screen projection of local up, even when the camera rolls", () => {
  // Camera rolled 30° about its forward axis: right and up tilt, so local up projects off the screen's vertical.
  const angle = Math.PI / 6;
  const rolled = { forward: [0, 1, 0], right: [Math.cos(angle), 0, Math.sin(angle)], up: [-Math.sin(angle), 0, Math.cos(angle)] };
  const shape = petalShape({ centre: [0, .3, -.1], size: .0004, pixel: PIXEL, ...rolled });
  const expected = [Math.sin(angle), Math.cos(angle)];
  assert.ok(Math.abs(shape.minorDir[0] - expected[0]) < 1e-9 && Math.abs(shape.minorDir[1] - expected[1]) < 1e-9, `minor ${shape.minorDir}`);
  assert.ok(Math.abs(shape.majorDir[0] * shape.minorDir[0] + shape.majorDir[1] * shape.minorDir[1]) < 1e-12, "major is perpendicular to minor");
});

test("petalShape(): the radius is in device pixels, so halving the pixel size (doubling DPR) doubles it", () => {
  const at1 = petalShape({ centre: [0, .3, -.1], size: .0004, pixel: PIXEL, ...level });
  const at2 = petalShape({ centre: [0, .3, -.1], size: .0004, pixel: PIXEL / 2, ...level });
  assert.ok(Math.abs(at2.petalPx / at1.petalPx - 2) < 1e-9, "device pixels scale with the drawing buffer");
});

test("petalShape(): the dot blend is 1 below DOT_PX_LOW pixels, 0 above DOT_PX_HIGH, and smooth between", () => {
  const radiusAt = px => ({ centre: [0, 1, 0], size: px * PIXEL, pixel: PIXEL, ...level });
  assert.equal(petalShape(radiusAt(DOT_PX_LOW / 2)).dotness, 1);
  assert.equal(petalShape(radiusAt(DOT_PX_HIGH * 2)).dotness, 0);
  const mid = petalShape(radiusAt((DOT_PX_LOW + DOT_PX_HIGH) / 2)).dotness;
  assert.ok(mid > 0 && mid < 1);
});

test("in a daytime eclipse the glow pass runs for the eclipse-blooms, which ignore the night", () => {
  const { gl, calls, shaders } = fakeGL();
  const flowers = createFlowers(gl, { vistaDepth: () => sceneVista });
  flowers.setMeadow(meadow);
  calls.length = 0;
  flowers.draw(drawArgs({ floralNight: 0, day: .07, open: [0, 0, 0, 1] }));
  assert.ok(calls.some(([name, location, value]) => name === "uniform1i" && location.name === "uMode" && value === MODE_GLOW));
  const vertex = shaders().find(source => source.includes("aQuadCorner"));
  assert.ok(vertex.includes("vIntensity = (vKind == ECLIPSE ? 1. : uNight) * pulse;"));
});
