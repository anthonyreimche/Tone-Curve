// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Tone Curve in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the panel reads it through api.i18n, and what it
// registers (the panel's title, Preferences ▸ Tone Curve) Safelight translates
// under the same keys. The curve editor is core's and brings its own text.
// Every locale file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate } from "../src/index";
import { React, initRuntime } from "../src/rt";
import { TONE_CURVE_MASK_PANEL, ToneCurvePanel } from "../src/ToneCurvePanel";
import manifest from "../safelight.json";
import { DEFAULT_CURVES, fakeApi } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(cleanup);

/** Every key Tone Curve shows: what it registers, and what its panels ask for
 *  in every state they have. */
function shownKeys(): Set<string> {
  const keys = new Set<string>();
  const rig = fakeApi();
  activate(rig.api);
  for (const p of rig.panels) keys.add(p.title);
  for (const s of rig.settingsSections) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
      if (f.type === "select") for (const o of f.options) keys.add(o.label);
    }
  }
  keys.add(manifest.name);
  for (const show of [false, true]) {
    act(() => rig.setSetting("showPointValues", show));
    render(<ToneCurvePanel />);
    const Mask = TONE_CURVE_MASK_PANEL.component;
    render(<Mask />);
    cleanup();
  }
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Tone Curve in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.12");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("titles its panel in the language in use, and keeps Undo's step names in English", () => {
    const fr = locale("fr");
    const rig = fakeApi(DEFAULT_CURVES, { language: "fr", messages: fr });
    initRuntime(rig.api);
    render(<ToneCurvePanel />);
    expect(screen.getByRole("region", { name: fr["Tone Curve"] })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Tone Curve" })).toBeNull();
    act(() => rig.editor().onCommit());
    expect(rig.calls).toEqual([{ commitEdit: "Tone Curve" }]);
  });
});
