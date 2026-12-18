// A stand-in Safelight API over real React and zustand. The develop store holds
// the curves the way core's does and records every write; the settings are a
// plain map that tells its listeners; core's Panel draws its children and core's
// CurveEditor is replaced by a stub that keeps the props it was last rendered
// with, so a test can drive an edit and its commit the way the real one would.

import * as React from "react";
import { create, type StoreApi } from "zustand";
import type {
  CurveEditorProps,
  CurvePoint,
  DevelopParams,
  DevelopState,
  MaskParamScope,
  PanelContribution,
  PanelProps,
  ProcessingStageContribution,
  SafelightAPI,
  SettingsContribution,
  ToneCurveChannel,
  ToneCurves,
} from "../../src/safelight";
import { fakeCurves, type FakeCurves } from "./curves";

export type DevelopCall =
  | { setToneCurve: ToneCurveChannel; points: CurvePoint[] }
  | { commitEdit: string }
  | { resetParams: (keyof DevelopParams)[]; label: string };

const LINE = [
  { x: 0, y: 0 },
  { x: 1, y: 1 },
];
export const DEFAULT_CURVES: ToneCurves = { rgb: LINE, red: LINE, green: LINE, blue: LINE };

/** The part of core's develop store the panel and its reset use. */
export type DevelopSlice = Pick<DevelopState, "setToneCurve" | "commitEdit" | "resetParams" | "histogram"> & {
  params: Pick<DevelopParams, "toneCurve" | "processVersion">;
};

/** The part of a mask's scope the mask instance uses. */
type MaskSlice = Pick<MaskParamScope, "toneCurve" | "setToneCurve" | "commit">;

/** The parts of the API this extension reaches for. */
interface ApiSlice {
  version: SafelightAPI["version"];
  extensionId: string;
  react: SafelightAPI["react"];
  registerPanel: SafelightAPI["registerPanel"];
  registerProcessingStage: SafelightAPI["registerProcessingStage"];
  registerSettings: SafelightAPI["registerSettings"];
  settings: Pick<SafelightAPI["settings"], "get" | "onChange">;
  i18n: SafelightAPI["i18n"];
  components: Pick<SafelightAPI["components"], "Panel" | "CurveEditor">;
  stores: { useDevelopStore: StoreApi<DevelopSlice> };
  develop: { useMaskScope: () => MaskSlice; curves: FakeCurves["curves"] };
}

export interface Rig {
  api: SafelightAPI;
  develop: StoreApi<DevelopSlice>;
  calls: DevelopCall[];
  panels: PanelContribution[];
  stages: ProcessingStageContribution[];
  settingsSections: SettingsContribution[];
  /** Set one of the extension's settings, telling its listeners. */
  setSetting(key: string, value: unknown): void;
  /** The props core's CurveEditor was last rendered with. */
  editor(): CurveEditorProps;
  mask: { toneCurve: ToneCurves | undefined; commits: string[] };
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export interface Language {
  language?: string;
  messages?: Record<string, string>;
}

export function fakeApi(toneCurve: ToneCurves = DEFAULT_CURVES, { language = "en", messages = {} }: Language = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const calls: DevelopCall[] = [];
  const panels: PanelContribution[] = [];
  const stages: ProcessingStageContribution[] = [];
  const settingsSections: SettingsContribution[] = [];
  const settings = new Map<string, unknown>();
  const listeners = new Set<(key: string, value: unknown) => void>();
  const mask: Rig["mask"] = { toneCurve: undefined, commits: [] };
  const maskStore = create<{ toneCurve: ToneCurves | undefined }>(() => ({ toneCurve: undefined }));
  let lastEditor: CurveEditorProps | null = null;

  const develop = create<DevelopSlice>()((set) => ({
    params: { toneCurve, processVersion: 2 },
    histogram: null,
    setToneCurve: (channel, points) => {
      calls.push({ setToneCurve: channel, points });
      set((s) => ({ params: { ...s.params, toneCurve: { ...s.params.toneCurve, [channel]: points } } }));
    },
    commitEdit: async (label) => {
      calls.push({ commitEdit: label });
    },
    resetParams: async (keys, label) => {
      calls.push({ resetParams: keys, label });
      set((s) => ({ params: { ...s.params, toneCurve: DEFAULT_CURVES } }));
    },
  }));

  function Panel({ children, title }: PanelProps) {
    return React.createElement("section", { "aria-label": title }, children);
  }

  function CurveEditor(props: CurveEditorProps) {
    lastEditor = props;
    return React.createElement("div", { "data-testid": "curve-editor" }, props.showPointValues ? "values" : "");
  }

  const api: ApiSlice = {
    version: 1,
    extensionId: "safelight.tone-curve",
    react: React,
    registerPanel: (c) => void panels.push(c),
    registerProcessingStage: (c) => void stages.push(c),
    registerSettings: (c) => void settingsSections.push(c),
    settings: {
      get: <T,>(key: string, fallback: T) => (settings.has(key) ? (settings.get(key) as T) : fallback),
      onChange: (cb) => {
        listeners.add(cb);
        return () => void listeners.delete(cb);
      },
    },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    components: { Panel, CurveEditor },
    stores: { useDevelopStore: develop },
    develop: {
      useMaskScope: (): MaskSlice => {
        const value = maskStore((s) => s.toneCurve);
        return {
          toneCurve: value,
          setToneCurve: (next) => {
            mask.toneCurve = next;
            maskStore.setState({ toneCurve: next });
          },
          commit: (label) => void mask.commits.push(label),
        };
      },
      curves: fakeCurves([DEFAULT_CURVES]).curves,
    },
  };

  return {
    api: api as unknown as SafelightAPI,
    develop,
    calls,
    panels,
    stages,
    settingsSections,
    setSetting: (key, value) => {
      settings.set(key, value);
      for (const cb of listeners) cb(key, value);
    },
    editor: () => {
      if (!lastEditor) throw new Error("CurveEditor has not rendered");
      return lastEditor;
    },
    mask,
    asked,
  };
}
