//#region src/rt.ts
var e, t;
function n(n) {
	t = n, e = n.react;
}
//#endregion
//#region src/ToneCurvePanel.tsx
var r = "showPointValues", i = "showHistogram", a = [{
	x: 0,
	y: 0
}, {
	x: 1,
	y: 1
}], o = {
	rgb: a,
	red: a,
	green: a,
	blue: a
};
function s(n, r) {
	let i = () => t.settings.get(n, r), [a, o] = e.useState(i);
	return e.useEffect(() => t.settings.onChange(() => o(i())), []), a;
}
var c = () => s(r, !1);
function l() {
	let { Panel: n } = t.components, r = t.i18n.useT();
	return /* @__PURE__ */ e.createElement(n, {
		id: "Tone Curve",
		title: r("Tone Curve")
	}, /* @__PURE__ */ e.createElement(u, null));
}
function u() {
	let { CurveEditor: n } = t.components, r = t.stores.useDevelopStore, a = r((e) => e.params.toneCurve), o = r((e) => e.setToneCurve), l = r((e) => e.commitEdit), u = c(), d = s(i, !0), f = r((e) => d ? e.histogram : null);
	return /* @__PURE__ */ e.createElement(n, {
		curves: a,
		onChange: o,
		onCommit: () => void l("Tone Curve"),
		showPointValues: u,
		histogram: f
	});
}
function d() {
	let { CurveEditor: n } = t.components, r = t.develop.useMaskScope(), i = r.toneCurve ?? o, a = c();
	return /* @__PURE__ */ e.createElement(n, {
		compact: !0,
		curves: i,
		onChange: (e, t) => r.setToneCurve({
			...i,
			[e]: t
		}),
		onCommit: () => r.commit("Mask Tone Curve"),
		showPointValues: a
	});
}
var f = {
	component: d,
	order: 30,
	owns: ["toneCurve"]
}, p = {
	title: "Tone Curve",
	order: 50,
	keywords: [
		"curve",
		"point",
		"input",
		"output",
		"levels",
		"numbers",
		"exact",
		"histogram"
	],
	fields: [{
		key: r,
		label: "Show point values",
		hint: "Show In and Out boxes under the curve for the selected point, in 0–255 levels, to read or type exact values.",
		type: "boolean",
		default: !1
	}, {
		key: i,
		label: "Show histogram",
		hint: "Show the photo's histogram faintly behind the curve: its brightness under RGB, and each colour's own under R, G and B.",
		type: "boolean",
		default: !0
	}]
}, m = "safelight.tone-curve.curve", h = "vec3 applyToneCurve(vec3 c) {\n  c = clamp(c, 0.0, 1.0);\n  // Per-channel LUTs packed into RGBA (master curve already composed in).\n  c.r = texture(uCurve, vec2(c.r, 0.5)).r;\n  c.g = texture(uCurve, vec2(c.g, 0.5)).g;\n  c.b = texture(uCurve, vec2(c.b, 0.5)).b;\n  return c;\n}", g = "vec3 applyToneCurve(vec3 c) {\n#if SL_PROCESS_VERSION >= 2\n  vec3 s = clamp(c, 0.0, 1.0);\n  vec3 t = vec3(texture(uCurve, vec2(s.r, 0.5)).r, texture(uCurve, vec2(s.g, 0.5)).g, texture(uCurve, vec2(s.b, 0.5)).b);\n  return t + (c - s);\n#else\n  c = clamp(c, 0.0, 1.0);\n  // Per-channel LUTs packed into RGBA (master curve already composed in).\n  c.r = texture(uCurve, vec2(c.r, 0.5)).r;\n  c.g = texture(uCurve, vec2(c.g, 0.5)).g;\n  c.b = texture(uCurve, vec2(c.b, 0.5)).b;\n  return c;\n#endif\n}", _ = 0, v = ({ toneCurve: e }) => ({ uCurve: {
	data: t.develop.curves.buildLUT(e),
	width: 256,
	height: 1,
	format: "rgba8",
	version: ++_
} }), y = (e, n) => e.processVersion >= 2 ? { uCurve: {
	data: t.develop.curves.buildLUTFloat(e.toneCurve),
	width: 256,
	height: 1,
	format: "rgba16f",
	version: ++_
} } : v(e, n);
function b(e) {
	let n = {
		id: m,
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
		helpers: h,
		uniforms: [],
		derive: v
	} : {
		...n,
		glsl: "if (uCurveActive) c = applyToneCurve(c);",
		helpers: g,
		uniforms: [{
			key: "uCurveActive",
			glslType: "bool",
			default: !1
		}],
		dormantWhen: { uCurveActive: !1 },
		derive: (e, n) => ({
			...y(e, n),
			uCurveActive: !t.develop.curves.isIdentity(e.toneCurve)
		})
	};
}
//#endregion
//#region src/index.tsx
var x = "core.tone-curve", S = 3;
function C(e) {
	n(e), e.registerProcessingStage(b(3)), e.registerPanel({
		id: x,
		title: "Tone Curve",
		component: l,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 6,
			width: 280,
			height: 220
		},
		modules: ["develop"],
		onReset: () => void e.stores.useDevelopStore.getState().resetParams(["toneCurve"], "Reset Tone Curve"),
		mask: f
	}), e.registerSettings(p);
}
//#endregion
export { S as LINE, x as PANEL_ID, C as activate };

//# sourceMappingURL=index.js.map