// Core's curve maths as the unit suite sees them: each table is a fresh array
// the test can find again, recorded with the curves it was built from, and
// the curves count as straight only when the test lists them. The GPU suite
// runs core's real maths.

import type { SafelightAPI, ToneCurves } from "../../src/safelight";

type Curves = SafelightAPI["develop"]["curves"];

export interface FakeCurves {
  curves: Pick<Curves, "buildLUT" | "buildLUTFloat" | "isIdentity">;
  tables: { curves: ToneCurves; data: Uint8Array | Float32Array }[];
  straight: Set<ToneCurves>;
}

export function fakeCurves(straight: ToneCurves[] = []): FakeCurves {
  const tables: FakeCurves["tables"] = [];
  const known = new Set(straight);
  const buildLUT = (curves: ToneCurves): Uint8Array => {
    const data = new Uint8Array(256 * 4).fill(tables.length + 1);
    tables.push({ curves, data });
    return data;
  };
  const buildLUTFloat = (curves: ToneCurves): Float32Array => {
    const data = new Float32Array(256 * 4).fill(tables.length + 1);
    tables.push({ curves, data });
    return data;
  };
  return { curves: { buildLUT, buildLUTFloat, isIdentity: (c) => known.has(c) }, tables, straight: known };
}

/** An API with only core's curve maths, for suites that build the stage
 *  without the panel. */
export function curvesApi(f: FakeCurves): SafelightAPI {
  return { develop: { curves: f.curves } } as unknown as SafelightAPI;
}
