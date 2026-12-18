// The panel and its mask instance: core's CurveEditor over the photo's curves
// (each drag one "Tone Curve" step) and over the mask's own, both following
// Preferences ▸ Tone Curve ▸ Show point values live, without reopening. The
// photo's histogram, Develop's own, lies behind the photo's curves unless
// Preferences ▸ Tone Curve ▸ Show histogram is off; a mask's curves have none.

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { React, initRuntime } from "../src/rt";
import { TONE_CURVE_MASK_PANEL, ToneCurvePanel } from "../src/ToneCurvePanel";
import { DEFAULT_CURVES, fakeApi } from "./support/fake-api";

const BENT = [
  { x: 0, y: 0.1 },
  { x: 1, y: 0.9 },
];

const HISTOGRAM = {
  r: new Uint32Array(256).fill(1),
  g: new Uint32Array(256).fill(2),
  b: new Uint32Array(256).fill(3),
  luma: new Uint32Array(256).fill(4),
};

afterEach(cleanup);

describe("the Tone Curve panel", () => {
  it("edits the photo's curves and commits each drag as one step", () => {
    const rig = fakeApi();
    initRuntime(rig.api);
    render(<ToneCurvePanel />);
    expect(rig.editor()).toMatchObject({ curves: DEFAULT_CURVES, showPointValues: false });
    expect(rig.editor().compact).toBeUndefined();
    act(() => {
      rig.editor().onChange("green", BENT);
      rig.editor().onCommit();
    });
    expect(rig.calls).toEqual([{ setToneCurve: "green", points: BENT }, { commitEdit: "Tone Curve" }]);
    expect(rig.editor().curves.green).toEqual(BENT);
  });

  it("shows the point values as soon as the preference turns them on", () => {
    const rig = fakeApi();
    initRuntime(rig.api);
    render(<ToneCurvePanel />);
    act(() => rig.setSetting("showPointValues", true));
    expect(rig.editor().showPointValues).toBe(true);
  });

  it("draws Develop's histogram behind the curve, following each new one", () => {
    const rig = fakeApi();
    initRuntime(rig.api);
    render(<ToneCurvePanel />);
    expect(rig.editor().histogram).toBeNull();
    act(() => rig.develop.setState({ histogram: HISTOGRAM }));
    expect(rig.editor().histogram).toBe(HISTOGRAM);
  });

  it("leaves the histogram out as soon as the preference turns it off", () => {
    const rig = fakeApi();
    rig.develop.setState({ histogram: HISTOGRAM });
    initRuntime(rig.api);
    render(<ToneCurvePanel />);
    act(() => rig.setSetting("showHistogram", false));
    expect(rig.editor().histogram).toBeNull();
  });
});

describe("the mask instance", () => {
  it("edits the mask's own curves, compact, from straight lines", () => {
    const rig = fakeApi();
    initRuntime(rig.api);
    const Mask = TONE_CURVE_MASK_PANEL.component;
    render(<Mask />);
    expect(rig.editor()).toMatchObject({ curves: DEFAULT_CURVES, compact: true });
    act(() => {
      rig.editor().onChange("rgb", BENT);
      rig.editor().onCommit();
    });
    expect(rig.mask.toneCurve).toEqual({ ...DEFAULT_CURVES, rgb: BENT });
    expect(rig.mask.commits).toEqual(["Mask Tone Curve"]);
    expect(rig.calls).toEqual([]);
  });

  it("follows the point-values preference too", () => {
    const rig = fakeApi();
    rig.setSetting("showPointValues", true);
    initRuntime(rig.api);
    const Mask = TONE_CURVE_MASK_PANEL.component;
    render(<Mask />);
    expect(rig.editor().showPointValues).toBe(true);
  });

  it("draws no histogram: the photo's isn't the mask's", () => {
    const rig = fakeApi();
    rig.develop.setState({ histogram: HISTOGRAM });
    initRuntime(rig.api);
    const Mask = TONE_CURVE_MASK_PANEL.component;
    render(<Mask />);
    expect(rig.editor().histogram).toBeUndefined();
  });
});
