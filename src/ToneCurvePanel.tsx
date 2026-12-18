// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Develop "Tone Curve" panel and its per-mask instance, both core's
// CurveEditor: over the photo's curves, and over a mask's own. Preferences ▸
// Tone Curve's Show point values adds the selected point's In and Out boxes to
// both, live. Show histogram puts Develop's histogram behind the photo's
// curves; a mask's curves go without, since the photo's isn't the mask's.

import { React, api } from "./rt";
import type { MaskPanelContribution, ToneCurves } from "./safelight";

export const SHOW_POINT_VALUES = "showPointValues";
export const SHOW_HISTOGRAM = "showHistogram";

const LINE = [
  { x: 0, y: 0 },
  { x: 1, y: 1 },
];
const DEFAULT_CURVES: ToneCurves = { rgb: LINE, red: LINE, green: LINE, blue: LINE };

/** A preference, following changes while the panel is open. */
function useSetting(key: string, fallback: boolean): boolean {
  const read = () => api.settings.get(key, fallback);
  const [value, setValue] = React.useState(read);
  React.useEffect(() => api.settings.onChange(() => setValue(read())), []);
  return value;
}

const useShowPointValues = () => useSetting(SHOW_POINT_VALUES, false);

export function ToneCurvePanel() {
  const { Panel } = api.components;
  const t = api.i18n.useT();
  return (
    <Panel id="Tone Curve" title={t("Tone Curve")}>
      <GlobalCurveEditor />
    </Panel>
  );
}

// Its own component, so the editor mounts with the Panel's open state and
// draws its canvas each time it opens.
function GlobalCurveEditor() {
  const { CurveEditor } = api.components;
  const useDevelopStore = api.stores.useDevelopStore;
  const curves = useDevelopStore((s) => s.params.toneCurve);
  const setToneCurve = useDevelopStore((s) => s.setToneCurve);
  const commitEdit = useDevelopStore((s) => s.commitEdit);
  const showPointValues = useShowPointValues();
  const showHistogram = useSetting(SHOW_HISTOGRAM, true);
  const histogram = useDevelopStore((s) => (showHistogram ? s.histogram : null));
  return (
    <CurveEditor
      curves={curves}
      onChange={setToneCurve}
      onCommit={() => void commitEdit("Tone Curve")}
      showPointValues={showPointValues}
      histogram={histogram}
    />
  );
}

// A mask's curves start from the colour as developed (no base curve), and are
// absent until the sub-panel is added.
function ToneCurveMaskPanel() {
  const { CurveEditor } = api.components;
  const scope = api.develop.useMaskScope();
  const curves = scope.toneCurve ?? DEFAULT_CURVES;
  const showPointValues = useShowPointValues();
  return (
    <CurveEditor
      compact
      curves={curves}
      onChange={(channel, points) => scope.setToneCurve({ ...curves, [channel]: points })}
      onCommit={() => scope.commit("Mask Tone Curve")}
      showPointValues={showPointValues}
    />
  );
}

export const TONE_CURVE_MASK_PANEL: MaskPanelContribution = {
  component: ToneCurveMaskPanel,
  order: 30,
  owns: ["toneCurve"],
};
