//#region src/rt.ts
var e, t;
function n(n) {
	t = n, e = n.react;
}
//#endregion
//#region src/ToneCurvePanel.tsx
var r = "showPointValues", i = [{
	x: 0,
	y: 0
}, {
	x: 1,
	y: 1
}], a = {
	rgb: i,
	red: i,
	green: i,
	blue: i
};
function o() {
	let n = () => t.settings.get(r, !1), [i, a] = e.useState(n);
	return e.useEffect(() => t.settings.onChange(() => a(n())), []), i;
}
function s() {
	let { Panel: n } = t.components, r = t.i18n.useT();
	return /* @__PURE__ */ e.createElement(n, {
		id: "Tone Curve",
		title: r("Tone Curve")
	}, /* @__PURE__ */ e.createElement(c, null));
}
function c() {
	let { CurveEditor: n } = t.components, r = t.stores.useDevelopStore, i = r((e) => e.params.toneCurve), a = r((e) => e.setToneCurve), s = r((e) => e.commitEdit), c = o();
	return /* @__PURE__ */ e.createElement(n, {
		curves: i,
		onChange: a,
		onCommit: () => void s("Tone Curve"),
		showPointValues: c
	});
}
function l() {
	let { CurveEditor: n } = t.components, r = t.develop.useMaskScope(), i = r.toneCurve ?? a, s = o();
	return /* @__PURE__ */ e.createElement(n, {
		compact: !0,
		curves: i,
		onChange: (e, t) => r.setToneCurve({
			...i,
			[e]: t
		}),
		onCommit: () => r.commit("Mask Tone Curve"),
		showPointValues: s
	});
}
var u = {
	component: l,
	order: 30,
	owns: ["toneCurve"]
}, d = {
	title: "Tone Curve",
	order: 50,
	keywords: [
		"curve",
		"point",
		"input",
		"output",
		"levels",
		"numbers",
		"exact"
	],
	fields: [{
		key: r,
		label: "Show point values",
		hint: "Show In and Out boxes under the curve for the selected point, in 0–255 levels, to read or type exact values.",
		type: "boolean",
		default: !1
	}]
}, f = "safelight.tone-curve.curve", p = "vec3 applyToneCurve(vec3 c) {\n  c = clamp(c, 0.0, 1.0);\n  // Per-channel LUTs packed into RGBA (master curve already composed in).\n  c.r = texture(uCurve, vec2(c.r, 0.5)).r;\n  c.g = texture(uCurve, vec2(c.g, 0.5)).g;\n  c.b = texture(uCurve, vec2(c.b, 0.5)).b;\n  return c;\n}", m = "vec3 applyToneCurve(vec3 c) {\n#if SL_PROCESS_VERSION >= 2\n  vec3 s = clamp(c, 0.0, 1.0);\n  vec3 t = vec3(texture(uCurve, vec2(s.r, 0.5)).r, texture(uCurve, vec2(s.g, 0.5)).g, texture(uCurve, vec2(s.b, 0.5)).b);\n  return t + (c - s);\n#else\n  c = clamp(c, 0.0, 1.0);\n  // Per-channel LUTs packed into RGBA (master curve already composed in).\n  c.r = texture(uCurve, vec2(c.r, 0.5)).r;\n  c.g = texture(uCurve, vec2(c.g, 0.5)).g;\n  c.b = texture(uCurve, vec2(c.b, 0.5)).b;\n  return c;\n#endif\n}", h = 0, g = ({ toneCurve: e }) => ({ uCurve: {
	data: t.develop.curves.buildLUT(e),
	width: 256,
	height: 1,
	format: "rgba8",
	version: ++h
} }), _ = (e, n) => e.processVersion >= 2 ? { uCurve: {
	data: t.develop.curves.buildLUTFloat(e.toneCurve),
	width: 256,
	height: 1,
	format: "rgba16f",
	version: ++h
} } : g(e, n);
function v(e) {
	let n = {
		id: f,
		name: "Tone Curve",
		phase: "display-adjust",
		anchor: "tone-curve",
		textures: [{
			key: "uCurve",
			kind: "photo"
		}]
	};
	return e === 1 ? {
		...n,
		glsl: "c = applyToneCurve(c);",
		helpers: p,
		uniforms: [],
		derive: g
	} : {
		...n,
		glsl: "if (uCurveActive) c = applyToneCurve(c);",
		helpers: m,
		uniforms: [{
			key: "uCurveActive",
			glslType: "bool",
			default: !1
		}],
		dormantWhen: { uCurveActive: !1 },
		derive: (e, n) => ({
			..._(e, n),
			uCurveActive: !t.develop.curves.isIdentity(e.toneCurve)
		})
	};
}
//#endregion
//#region src/index.tsx
var y = "core.tone-curve", b = 3;
function x(e) {
	n(e), e.registerProcessingStage(v(3)), e.registerPanel({
		id: y,
		title: "Tone Curve",
		component: s,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 6,
			width: 280,
			height: 220
		},
		modules: ["develop"],
		onReset: () => void e.stores.useDevelopStore.getState().resetParams(["toneCurve"], "Reset Tone Curve"),
		mask: u
	}), e.registerSettings(d);
}
//#endregion
export { b as LINE, y as PANEL_ID, x as activate };

//# sourceMappingURL=index.js.map