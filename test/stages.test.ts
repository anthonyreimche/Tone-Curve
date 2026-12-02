// The stage each release line registers, and the table it reads. Its text is
// pinned with the hashes Safelight's own tests hold for its copy of it
// (src/rendering/webgl/essential-stages.test.ts in the app): a change here
// fails until the app's copy changes the same way, so the program a line
// builds stays the one the app froze for that line's process version.

import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { initRuntime } from "../src/rt";
import type { DevelopParams, ProcessingStageContribution, StageDeriveContext, StageTextureData, ToneCurves } from "../src/safelight";
import { type Line, STAGE_ID, toneCurveStage } from "../src/stages";
import { curvesApi, fakeCurves, type FakeCurves } from "./support/curves";
import { DEFAULT_CURVES } from "./support/fake-api";

const LINE_HASHES: Record<Line, string> = {
  1: "08fe7f3021f135193e885c5e352722c697401e2755e075b93c476718a8495863",
  2: "f7592ca5128d47f9e5c97a5ad7f41224760ee3fd07cc7737000240ebee6d98b1",
  3: "f7592ca5128d47f9e5c97a5ad7f41224760ee3fd07cc7737000240ebee6d98b1",
};

/** What a line's hash covers, as the app's stageText writes it. */
const stageText = (s: ProcessingStageContribution): string =>
  JSON.stringify([s.id, s.phase, s.priority ?? null, s.anchor ?? null, s.glsl, s.helpers ?? null, s.uniforms, s.textures ?? null]);

const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");

const CTX: StageDeriveContext = { settings: (_key, fallback) => fallback };

/** The source as the host's GLSL preprocessor leaves it for a photo at
 *  `version`: the `#if SL_PROCESS_VERSION >= n` branches resolved and the
 *  directive lines gone. */
function forVersion(src: string, version: number): string {
  const taking: boolean[] = [];
  const out: string[] = [];
  for (const line of src.split("\n")) {
    const open = /^\s*#if SL_PROCESS_VERSION >= (\d+)\s*$/.exec(line);
    if (open) taking.push(version >= Number(open[1]));
    else if (/^\s*#else\s*$/.test(line)) taking.push(!taking.pop());
    else if (/^\s*#endif\s*$/.test(line)) taking.pop();
    else if (taking.every(Boolean)) out.push(line);
  }
  expect(taking).toEqual([]);
  return out.join("\n");
}

const S_CURVE: ToneCurves = {
  ...DEFAULT_CURVES,
  rgb: [
    { x: 0, y: 0 },
    { x: 0.25, y: 0.18 },
    { x: 0.75, y: 0.82 },
    { x: 1, y: 1 },
  ],
};

/** The params a stage derives from: only the curves and process version matter. */
const paramsOf = (toneCurve: ToneCurves, processVersion = 2) => ({ toneCurve, processVersion }) as DevelopParams;

const tableOf = (stage: ProcessingStageContribution, curves: ToneCurves, processVersion = 2) =>
  stage.derive?.(paramsOf(curves, processVersion), CTX).uCurve as StageTextureData;

let core: FakeCurves;

beforeEach(() => {
  core = fakeCurves([DEFAULT_CURVES]);
  initRuntime(curvesApi(core));
});

describe("dormantWhen", () => {
  const rule = (line: Line) => Object.entries(toneCurveStage(line).dormantWhen ?? {});

  /** Whether the curves leave the stage's rule true, as the stage derives them. */
  const holds = (curves: ToneCurves): boolean => {
    const stage = toneCurveStage(3);
    const derived: Record<string, unknown> = stage.derive?.(paramsOf(curves), CTX) ?? {};
    expect(rule(3)).not.toEqual([]);
    return rule(3).every(([key, value]) => derived[key] === value);
  };

  it("is off on line 1, which looks every pixel up and clips what it passes", () => {
    expect(toneCurveStage(1).dormantWhen).toBeUndefined();
  });

  it.each([2, 3] as const)("lets line %i sleep while every curve is straight", (line) => {
    expect(toneCurveStage(line).dormantWhen).toEqual({ uCurveActive: false });
  });

  it.each([2, 3] as const)("names a bool uniform line %i declares, and no array", (line) => {
    expect(rule(line)).not.toEqual([]);
    for (const [key] of rule(line)) {
      const uniform = toneCurveStage(line).uniforms.find((u) => u.key === key);
      expect(uniform?.glslType).toBe("bool");
      expect(uniform).not.toHaveProperty("length");
    }
  });

  it("holds for curves core calls straight and breaks for any it doesn't", () => {
    expect(holds(DEFAULT_CURVES)).toBe(true);
    expect(holds(S_CURVE)).toBe(false);
    for (const channel of ["red", "green", "blue"] as const) {
      expect(holds({ ...DEFAULT_CURVES, [channel]: S_CURVE.rgb })).toBe(false);
    }
    core.straight.add(S_CURVE);
    expect(holds(S_CURVE)).toBe(true);
  });
});

describe("toneCurveStage", () => {
  it.each([1, 2, 3] as const)("registers line %i's text as the app froze it", (line) => {
    expect(sha256(stageText(toneCurveStage(line)))).toBe(LINE_HASHES[line]);
  });

  it("runs at the tone-curve anchor and reads one photo table", () => {
    expect(toneCurveStage(3)).toMatchObject({
      id: STAGE_ID,
      phase: "display-adjust",
      anchor: "tone-curve",
      textures: [{ key: "uCurve", kind: "photo" }],
    });
  });

  it.each([2, 3] as const)("keeps the range past the table on line %i for process version 2 and later", (line) => {
    const helpers = forVersion(toneCurveStage(line).helpers ?? "", 2);
    expect(helpers).not.toMatch(/\bc\s*=\s*clamp\(c\b/);
    expect(helpers).toMatch(/vec3 s = clamp\(c, 0\.0, 1\.0\);/);
    for (const ch of ["r", "g", "b"]) expect(helpers).toContain(`texture(uCurve, vec2(s.${ch}, 0.5)).${ch}`);
    expect(helpers).toMatch(/return \w+ \+ \(c - s\);\s*\}$/);
    expect(forVersion(toneCurveStage(line).helpers ?? "", 3)).toBe(helpers);
  });

  it.each([2, 3] as const)("gives a process version 1 photo line 1's clipping lookup on line %i", (line) => {
    expect(forVersion(toneCurveStage(line).helpers ?? "", 1)).toBe(toneCurveStage(1).helpers);
  });

  it("puts each directive on its own line, and none in line 1's frozen text", () => {
    expect(toneCurveStage(1).helpers).not.toContain("#");
    const helpers = toneCurveStage(3).helpers ?? "";
    expect(helpers).toContain("#if SL_PROCESS_VERSION >= 2");
    for (const l of helpers.split("\n").filter((x) => x.trim().startsWith("#"))) {
      expect(l).toMatch(/^(#if SL_PROCESS_VERSION >= 2|#else|#endif)$/);
    }
  });

  it("runs on every pixel on line 1, and only for a bent curve from line 2", () => {
    expect(toneCurveStage(1).glsl).toBe("c = applyToneCurve(c);");
    expect(toneCurveStage(1).uniforms).toEqual([]);
    expect(toneCurveStage(3).glsl).toBe("if (uCurveActive) c = applyToneCurve(c);");
    expect(toneCurveStage(3).derive?.(paramsOf(S_CURVE), CTX)).toMatchObject({ uCurveActive: true });
    expect(toneCurveStage(3).derive?.(paramsOf(DEFAULT_CURVES), CTX)).toMatchObject({ uCurveActive: false });
  });

  it("fills line 1's 8-bit table with core's table of the photo's curves", () => {
    const table = tableOf(toneCurveStage(1), S_CURVE);
    expect(table).toMatchObject({ width: 256, height: 1, format: "rgba8" });
    expect(core.tables).toHaveLength(1);
    expect(core.tables[0].curves).toBe(S_CURVE);
    expect(core.tables[0].data).toBeInstanceOf(Uint8Array);
    expect(table.data).toBe(core.tables[0].data);
  });

  it.each([2, 3] as const)("fills line %i's table in half floats, so the curve is not quantized", (line) => {
    const table = tableOf(toneCurveStage(line), S_CURVE);
    expect(table).toMatchObject({ width: 256, height: 1, format: "rgba16f" });
    expect(core.tables).toHaveLength(1);
    expect(core.tables[0].curves).toBe(S_CURVE);
    expect(core.tables[0].data).toBeInstanceOf(Float32Array);
    expect(table.data).toBe(core.tables[0].data);
  });

  // A process version 1 photo keeps the 8-bit table every line read before
  // the half-float one, so its curve renders as it was edited.
  it.each([1, 2, 3] as const)("fills line %i's table in 8 bits for a process version 1 photo", (line) => {
    const table = tableOf(toneCurveStage(line), S_CURVE, 1);
    expect(table).toMatchObject({ width: 256, height: 1, format: "rgba8" });
    expect(core.tables[0].data).toBeInstanceOf(Uint8Array);
    expect(table.data).toBe(core.tables[0].data);
  });

  it.each([2, 3] as const)("fills line %i's table in half floats for process versions 2 and 3", (line) => {
    for (const processVersion of [2, 3]) {
      expect(tableOf(toneCurveStage(line), S_CURVE, processVersion)).toMatchObject({ format: "rgba16f" });
    }
  });

  it("gives every table a new version, so the renderer uploads it", () => {
    const stage = toneCurveStage(3);
    expect(tableOf(stage, S_CURVE).version).not.toBe(tableOf(stage, S_CURVE).version);
  });

  it("derives line 1's table only, and line 3's table and switch", () => {
    expect(Object.keys(toneCurveStage(1).derive?.(paramsOf(S_CURVE), CTX) ?? {})).toEqual(["uCurve"]);
    expect(Object.keys(toneCurveStage(3).derive?.(paramsOf(S_CURVE), CTX) ?? {}).sort()).toEqual([
      "uCurve",
      "uCurveActive",
    ]);
  });
});
