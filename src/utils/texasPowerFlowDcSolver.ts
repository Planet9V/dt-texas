/**
 * Pure-TypeScript Linearized DC Power Flow (B · θ = P) Sparse PCG Solver,
 * PTDF Sensitivity & N-1 Line Outage Redistribution (LODF) Engine.
 *
 * Operates directly on `TexasSimulationGraph` (from `texasSimulationGraph.ts`):
 *  - Discovers connected AC components via BFS (handling ERCOT + WECC/SPP seams safely)
 *  - Assembles sparse CSR susceptance matrix B_ij = -1/X_pu, B_ii = Σ(1/X_pu)
 *  - Solves B · θ = P via Jacobi-Preconditioned Conjugate Gradient (PCG) in O(nnz · iters)
 *  - Computes exact corridor MW flows, thermal loading %, overloaded 345/138/765 kV corridors,
 *    bus-to-bus PTDF vectors, and N-1 outage flow redistribution (LODF).
 */

import type { ErcotZone } from '../types.ts';
import type {
  SimBranch,
  SimBus,
  TexasSimulationGraph,
} from './texasSimulationGraph.ts';

export type DcDispatchRegime =
  | 'base_merit'
  | 'summer_peak'
  | 'winter_freeze'
  | 'high_west_wind';

export interface DcPowerFlowOptions {
  regime?: DcDispatchRegime;
  loadScaleFactor?: number;
  outagedBranchIds?: string[];
  maxCgIterations?: number;
  cgTolerance?: number;
}

export interface SolvedBusAngle {
  busId: string;
  busNumber: number;
  name: string;
  ercotZone: ErcotZone;
  baseKv: number;
  componentId: number;
  isSlack: boolean;
  pGenMw: number;
  pLoadMw: number;
  pNetInjMw: number;
  vAngRad: number;
  vAngDeg: number;
}

export interface SolvedBranchFlow {
  branchId: string;
  name: string;
  fromBusNumber: number;
  toBusNumber: number;
  voltageKv: number;
  ercotZone: ErcotZone;
  xPu: number;
  rateAMva: number;
  pFlowMw: number; // positive = from -> to
  absFlowMw: number;
  loadingPct: number;
  outaged: boolean;
  overloaded: boolean; // >= 100%
  nearLimit: boolean; // >= 85% and < 100%
}

export interface DcPowerFlowResult {
  converged: boolean;
  iterations: number;
  maxResidualPu: number;
  solveTimeMs: number;
  baseMva: number;
  totalGenMw: number;
  totalLoadMw: number;
  slackAbsorptionMw: number;
  acComponentsCount: number;
  activeAcBranchesCount: number;
  overloadedCount: number;
  nearLimitCount: number;
  overloadedByVoltageKv: Record<string, number>;
  maxLoadingPct: number;
  busAngles: SolvedBusAngle[];
  branchFlows: SolvedBranchFlow[];
  topLoadedBranches: SolvedBranchFlow[];
  overloadedBranches: SolvedBranchFlow[];
}

export interface N1ContingencyShiftRow {
  branchId: string;
  name: string;
  voltageKv: number;
  ercotZone: ErcotZone;
  baseFlowMw: number;
  postFlowMw: number;
  deltaFlowMw: number;
  empiricalLodf: number;
  baseLoadingPct: number;
  postLoadingPct: number;
  causesNewOverload: boolean;
}

export interface N1ContingencyDcResult {
  outagedBranchId: string;
  outagedBranchName: string;
  outagedBaseFlowMw: number;
  baseOverloadedCount: number;
  postOverloadedCount: number;
  newOverloadsTriggeredCount: number;
  solveTimeMs: number;
  topImpactedBranches: N1ContingencyShiftRow[];
  postOverloadedBranches: N1ContingencyShiftRow[];
}

export interface PtdfSensitivityResult {
  fromBusNumber: number;
  toBusNumber: number;
  transferMw: number;
  solveTimeMs: number;
  iterations: number;
  topSensitivityBranches: Array<{
    branchId: string;
    name: string;
    voltageKv: number;
    ercotZone: ErcotZone;
    ptdf: number; // MW flow change on branch per 1 MW transfer (fromBus -> toBus)
    deltaMwForTransfer: number;
  }>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Solves A · x = b for symmetric positive semi-definite (SPD on non-slack submatrix)
 * matrix in CSR format using Jacobi-Preconditioned Conjugate Gradient (PCG).
 */
function solveCsrPcg(
  n: number,
  rowPtr: Int32Array,
  colIdx: Int32Array,
  vals: Float64Array,
  diagInv: Float64Array,
  b: Float64Array,
  maxIter: number,
  tol: number
): { x: Float64Array; iterations: number; maxResidual: number; converged: boolean } {
  const x = new Float64Array(n);
  if (n === 0) {
    return { x, iterations: 0, maxResidual: 0, converged: true };
  }

  const r = new Float64Array(n);
  const z = new Float64Array(n);
  const p = new Float64Array(n);
  const ap = new Float64Array(n);

  let maxB = 0;
  for (let i = 0; i < n; i++) {
    r[i] = b[i];
    const absB = Math.abs(b[i]);
    if (absB > maxB) maxB = absB;
    z[i] = diagInv[i] * r[i];
    p[i] = z[i];
  }

  if (maxB <= tol) {
    return { x, iterations: 0, maxResidual: maxB, converged: true };
  }

  let rzOld = 0;
  for (let i = 0; i < n; i++) rzOld += r[i] * z[i];

  let iter = 0;
  let maxRes = maxB;

  for (iter = 1; iter <= maxIter; iter++) {
    let pAp = 0;
    for (let i = 0; i < n; i++) {
      let sum = 0;
      const start = rowPtr[i];
      const end = rowPtr[i + 1];
      for (let k = start; k < end; k++) {
        sum += vals[k] * p[colIdx[k]];
      }
      ap[i] = sum;
      pAp += p[i] * sum;
    }

    if (Math.abs(pAp) < 1e-18) break;
    const alpha = rzOld / pAp;

    maxRes = 0;
    let rzNew = 0;
    for (let i = 0; i < n; i++) {
      x[i] += alpha * p[i];
      r[i] -= alpha * ap[i];
      const absR = Math.abs(r[i]);
      if (absR > maxRes) maxRes = absR;
      z[i] = diagInv[i] * r[i];
      rzNew += r[i] * z[i];
    }

    if (maxRes <= tol) {
      return { x, iterations: iter, maxResidual: maxRes, converged: true };
    }

    const beta = rzNew / Math.max(1e-24, rzOld);
    for (let i = 0; i < n; i++) {
      p[i] = z[i] + beta * p[i];
    }
    rzOld = rzNew;
  }

  return {
    x,
    iterations: iter,
    maxResidual: maxRes,
    converged: maxRes <= tol * 10,
  };
}

interface InternalPreparedSystem {
  busIndexByNumber: Map<number, number>;
  acBuses: SimBus[];
  acBranches: SimBranch[];
  outagedSet: Set<string>;
  componentIdOfBus: Int32Array;
  isSlackBus: Uint8Array;
  componentsCount: number;
  unknownIdxOfBus: Int32Array; // -1 if slack or isolated
  unknownCount: number;
  rowPtr: Int32Array;
  colIdx: Int32Array;
  vals: Float64Array;
  diagInv: Float64Array;
  branchFromIdx: Int32Array;
  branchToIdx: Int32Array;
  branchBpu: Float64Array;
}

function prepareDcSystem(
  graph: TexasSimulationGraph,
  outagedBranchIds: string[]
): InternalPreparedSystem {
  const outagedSet = new Set(outagedBranchIds);
  const acBuses = graph.buses.filter((b) => b.carrier === 'AC');
  const M = acBuses.length;
  const busIndexByNumber = new Map<number, number>();
  for (let i = 0; i < M; i++) {
    busIndexByNumber.set(acBuses[i].busNumber, i);
  }

  const acBranches = graph.branches.filter(
    (br) => br.carrier === 'AC' && br.status === 1
  );
  const E = acBranches.length;

  // Build adjacency for BFS component discovery (skipping outaged lines)
  const adjOffsets = new Int32Array(M + 1);
  const deg = new Int32Array(M);
  const branchFromIdx = new Int32Array(E).fill(-1);
  const branchToIdx = new Int32Array(E).fill(-1);
  const branchBpu = new Float64Array(E);

  for (let e = 0; e < E; e++) {
    const br = acBranches[e];
    const u = busIndexByNumber.get(br.fromBusNumber) ?? -1;
    const v = busIndexByNumber.get(br.toBusNumber) ?? -1;
    branchFromIdx[e] = u;
    branchToIdx[e] = v;
    const xSafe = Math.max(0.0005, Math.abs(br.xPu));
    branchBpu[e] = 1 / xSafe;
    if (u >= 0 && v >= 0 && u !== v && !outagedSet.has(br.branchId)) {
      deg[u]++;
      deg[v]++;
    }
  }

  for (let i = 0; i < M; i++) adjOffsets[i + 1] = adjOffsets[i] + deg[i];
  const cursor = adjOffsets.slice();
  const adjList = new Int32Array(adjOffsets[M]);
  for (let e = 0; e < E; e++) {
    if (outagedSet.has(acBranches[e].branchId)) continue;
    const u = branchFromIdx[e];
    const v = branchToIdx[e];
    if (u >= 0 && v >= 0 && u !== v) {
      adjList[cursor[u]++] = v;
      adjList[cursor[v]++] = u;
    }
  }

  // BFS to assign componentId and designate 1 slack bus per connected component
  const componentIdOfBus = new Int32Array(M).fill(-1);
  const isSlackBus = new Uint8Array(M);
  const queue = new Int32Array(M);
  let componentsCount = 0;

  for (let start = 0; start < M; start++) {
    if (componentIdOfBus[start] !== -1) continue;
    const compId = componentsCount++;
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = start;
    componentIdOfBus[start] = compId;

    let bestSlackIdx = start;
    let bestSlackScore =
      (acBuses[start].busNumber === graph.slackBusNumber ? 1e9 : 0) +
      (acBuses[start].busType === 3 ? 1e6 : acBuses[start].busType === 2 ? 1e3 : 0) +
      acBuses[start].baseKv;

    while (qHead < qTail) {
      const u = queue[qHead++];
      const sScore =
        (acBuses[u].busNumber === graph.slackBusNumber ? 1e9 : 0) +
        (acBuses[u].busType === 3 ? 1e6 : acBuses[u].busType === 2 ? 1e3 : 0) +
        acBuses[u].baseKv;
      if (sScore > bestSlackScore) {
        bestSlackScore = sScore;
        bestSlackIdx = u;
      }

      const aStart = adjOffsets[u];
      const aEnd = adjOffsets[u + 1];
      for (let p = aStart; p < aEnd; p++) {
        const w = adjList[p];
        if (componentIdOfBus[w] === -1) {
          componentIdOfBus[w] = compId;
          queue[qTail++] = w;
        }
      }
    }

    isSlackBus[bestSlackIdx] = 1;
  }

  // Map non-slack buses into reduced SPD system index [0..unknownCount)
  const unknownIdxOfBus = new Int32Array(M).fill(-1);
  let unknownCount = 0;
  for (let i = 0; i < M; i++) {
    if (!isSlackBus[i]) {
      unknownIdxOfBus[i] = unknownCount++;
    }
  }

  // Assemble sparse CSR B_bus over non-slack indices (deduplicating parallel branches)
  const rowMaps: Array<Map<number, number>> = Array.from(
    { length: unknownCount },
    () => new Map<number, number>()
  );
  const diagVals = new Float64Array(unknownCount);

  for (let e = 0; e < E; e++) {
    if (outagedSet.has(acBranches[e].branchId)) continue;
    const u = branchFromIdx[e];
    const v = branchToIdx[e];
    if (u < 0 || v < 0 || u === v) continue;
    const bVal = branchBpu[e];

    const iu = unknownIdxOfBus[u];
    const iv = unknownIdxOfBus[v];

    if (iu >= 0) {
      diagVals[iu] += bVal;
      if (iv >= 0) {
        rowMaps[iu].set(iv, (rowMaps[iu].get(iv) ?? 0) - bVal);
      }
    }
    if (iv >= 0) {
      diagVals[iv] += bVal;
      if (iu >= 0) {
        rowMaps[iv].set(iu, (rowMaps[iv].get(iu) ?? 0) - bVal);
      }
    }
  }

  const rowPtr = new Int32Array(unknownCount + 1);
  let nnz = 0;
  for (let i = 0; i < unknownCount; i++) {
    nnz += 1 + rowMaps[i].size;
    rowPtr[i + 1] = nnz;
  }

  const colIdx = new Int32Array(nnz);
  const vals = new Float64Array(nnz);
  const diagInv = new Float64Array(unknownCount);

  let ptr = 0;
  for (let i = 0; i < unknownCount; i++) {
    const d = Math.max(1e-6, diagVals[i]);
    diagInv[i] = 1 / d;
    colIdx[ptr] = i;
    vals[ptr] = d;
    ptr++;
    for (const [col, offVal] of rowMaps[i]) {
      colIdx[ptr] = col;
      vals[ptr] = offVal;
      ptr++;
    }
  }

  return {
    busIndexByNumber,
    acBuses,
    acBranches,
    outagedSet,
    componentIdOfBus,
    isSlackBus,
    componentsCount,
    unknownIdxOfBus,
    unknownCount,
    rowPtr,
    colIdx,
    vals,
    diagInv,
    branchFromIdx,
    branchToIdx,
    branchBpu,
  };
}

function computeBusInjectionsMw(
  graph: TexasSimulationGraph,
  sys: InternalPreparedSystem,
  options: DcPowerFlowOptions
): { pGenOfBus: Float64Array; pLoadOfBus: Float64Array } {
  const M = sys.acBuses.length;
  const pLoadOfBus = new Float64Array(M);
  const pGenRawOfBus = new Float64Array(M);
  const regime = options.regime ?? 'base_merit';
  const loadScale = clamp(
    options.loadScaleFactor ??
      (regime === 'summer_peak' ? 1.12 : regime === 'winter_freeze' ? 1.05 : 1.0),
    0.4,
    1.8
  );

  for (let i = 0; i < M; i++) {
    pLoadOfBus[i] = Math.max(0, sys.acBuses[i].pdMw) * loadScale;
  }
  for (let i = 0; i < graph.derLoads.length; i++) {
    const dl = graph.derLoads[i];
    const bIdx = sys.busIndexByNumber.get(dl.busNumber);
    if (bIdx === undefined) continue;
    if (dl.isVppDispatchable) {
      // VPP reduces net demand during peak regimes
      const vppCredit = regime === 'summer_peak' ? 0.75 : 0.35;
      pGenRawOfBus[bIdx] += dl.curtailableMw * vppCredit;
    } else {
      pLoadOfBus[bIdx] += Math.max(0, dl.demandMw) * loadScale;
    }
  }

  // Available generator output per regime
  for (let i = 0; i < graph.generators.length; i++) {
    const g = graph.generators[i];
    if (g.status !== 1) continue;
    const bIdx = sys.busIndexByNumber.get(g.busNumber);
    if (bIdx === undefined) continue;

    let availFactor = g.summerAvailFactor;
    if (regime === 'winter_freeze') {
      availFactor = g.winterAvailFactor;
      if (g.category === 'natural_gas') availFactor *= 0.78; // unweatherized freeze stress
    } else if (regime === 'high_west_wind') {
      if (g.category === 'wind') availFactor = 0.78;
      else if (g.category === 'solar') availFactor = 0.72;
      else if (g.category === 'natural_gas') availFactor *= 0.65;
    }
    pGenRawOfBus[bIdx] += g.pMaxMw * clamp(availFactor, 0, 1);
  }

  // Balance generation to match load per connected component (so slack doesn't absorb huge artificial mismatch)
  const compLoad = new Float64Array(sys.componentsCount);
  const compGen = new Float64Array(sys.componentsCount);
  for (let i = 0; i < M; i++) {
    const c = sys.componentIdOfBus[i];
    compLoad[c] += pLoadOfBus[i];
    compGen[c] += pGenRawOfBus[i];
  }

  const pGenOfBus = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const c = sys.componentIdOfBus[i];
    const gSum = compGen[c];
    const lSum = compLoad[c];
    if (gSum > 1) {
      const scale = clamp(lSum / gSum, 0.05, 1.35);
      pGenOfBus[i] = pGenRawOfBus[i] * scale;
    } else {
      pGenOfBus[i] = pGenRawOfBus[i];
    }
  }

  return { pGenOfBus, pLoadOfBus };
}

function solveWithPreparedSystem(
  graph: TexasSimulationGraph,
  sys: InternalPreparedSystem,
  pGenOfBus: Float64Array,
  pLoadOfBus: Float64Array,
  maxIter: number,
  tol: number
): {
  anglesRad: Float64Array;
  iterations: number;
  maxResidualPu: number;
  converged: boolean;
} {
  const M = sys.acBuses.length;
  const baseMva = graph.baseMva || 100;
  const bVec = new Float64Array(sys.unknownCount);

  for (let i = 0; i < M; i++) {
    const uIdx = sys.unknownIdxOfBus[i];
    if (uIdx >= 0) {
      bVec[uIdx] = (pGenOfBus[i] - pLoadOfBus[i]) / baseMva;
    }
  }

  const pcg = solveCsrPcg(
    sys.unknownCount,
    sys.rowPtr,
    sys.colIdx,
    sys.vals,
    sys.diagInv,
    bVec,
    maxIter,
    tol
  );

  const anglesRad = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const uIdx = sys.unknownIdxOfBus[i];
    anglesRad[i] = uIdx >= 0 ? pcg.x[uIdx] : 0;
  }

  return {
    anglesRad,
    iterations: pcg.iterations,
    maxResidualPu: pcg.maxResidual,
    converged: pcg.converged,
  };
}

export function solveTexasDcPowerFlow(
  graph: TexasSimulationGraph,
  options: DcPowerFlowOptions = {}
): DcPowerFlowResult {
  const t0 = performance.now();
  const baseMva = graph.baseMva || 100;
  const outagedIds = options.outagedBranchIds ?? [];
  const maxIter = options.maxCgIterations ?? 800;
  const tol = options.cgTolerance ?? 1e-7;

  const sys = prepareDcSystem(graph, outagedIds);
  const { pGenOfBus, pLoadOfBus } = computeBusInjectionsMw(graph, sys, options);
  const solved = solveWithPreparedSystem(graph, sys, pGenOfBus, pLoadOfBus, maxIter, tol);

  const M = sys.acBuses.length;
  let totalGenMw = 0;
  let totalLoadMw = 0;
  let slackAbsorptionMw = 0;

  const busAngles: SolvedBusAngle[] = new Array(M);
  for (let i = 0; i < M; i++) {
    const b = sys.acBuses[i];
    const pG = pGenOfBus[i];
    const pL = pLoadOfBus[i];
    totalGenMw += pG;
    totalLoadMw += pL;
    if (sys.isSlackBus[i]) {
      slackAbsorptionMw += pL - pG;
    }
    const ang = solved.anglesRad[i];
    busAngles[i] = {
      busId: b.busId,
      busNumber: b.busNumber,
      name: b.name,
      ercotZone: b.ercotZone,
      baseKv: b.baseKv,
      componentId: sys.componentIdOfBus[i],
      isSlack: sys.isSlackBus[i] === 1,
      pGenMw: Number(pG.toFixed(2)),
      pLoadMw: Number(pL.toFixed(2)),
      pNetInjMw: Number((pG - pL).toFixed(2)),
      vAngRad: Number(ang.toFixed(6)),
      vAngDeg: Number(((ang * 180) / Math.PI).toFixed(3)),
    };
  }

  const E = sys.acBranches.length;
  const branchFlows: SolvedBranchFlow[] = new Array(E);
  const overloadedBranches: SolvedBranchFlow[] = [];
  const overloadedByVoltageKv: Record<string, number> = {};
  let activeAcBranchesCount = 0;
  let nearLimitCount = 0;
  let maxLoadingPct = 0;

  for (let e = 0; e < E; e++) {
    const br = sys.acBranches[e];
    const isOut = sys.outagedSet.has(br.branchId);
    const u = sys.branchFromIdx[e];
    const v = sys.branchToIdx[e];

    let pFlowMw = 0;
    if (!isOut && u >= 0 && v >= 0 && u !== v) {
      activeAcBranchesCount++;
      pFlowMw = (solved.anglesRad[u] - solved.anglesRad[v]) * sys.branchBpu[e] * baseMva;
    }
    const absFlowMw = Math.abs(pFlowMw);
    const rate = Math.max(10, br.rateAMva);
    const loadingPct = Number(((absFlowMw / rate) * 100).toFixed(1));
    const overloaded = !isOut && loadingPct >= 100;
    const nearLimit = !isOut && !overloaded && loadingPct >= 85;
    if (loadingPct > maxLoadingPct) maxLoadingPct = loadingPct;

    const row: SolvedBranchFlow = {
      branchId: br.branchId,
      name: br.name,
      fromBusNumber: br.fromBusNumber,
      toBusNumber: br.toBusNumber,
      voltageKv: br.voltageKv,
      ercotZone: br.ercotZone,
      xPu: br.xPu,
      rateAMva: rate,
      pFlowMw: Number(pFlowMw.toFixed(2)),
      absFlowMw: Number(absFlowMw.toFixed(2)),
      loadingPct,
      outaged: isOut,
      overloaded,
      nearLimit,
    };
    branchFlows[e] = row;

    if (overloaded) {
      overloadedBranches.push(row);
      const kvKey = `${br.voltageKv}kV`;
      overloadedByVoltageKv[kvKey] = (overloadedByVoltageKv[kvKey] ?? 0) + 1;
    } else if (nearLimit) {
      nearLimitCount++;
    }
  }

  const topLoadedBranches = [...branchFlows]
    .filter((b) => !b.outaged)
    .sort((a, b) => b.loadingPct - a.loadingPct)
    .slice(0, 25);

  const solveTimeMs = Number((performance.now() - t0).toFixed(3));

  return {
    converged: solved.converged,
    iterations: solved.iterations,
    maxResidualPu: Number(solved.maxResidualPu.toExponential(3)),
    solveTimeMs,
    baseMva,
    totalGenMw: Number(totalGenMw.toFixed(2)),
    totalLoadMw: Number(totalLoadMw.toFixed(2)),
    slackAbsorptionMw: Number(slackAbsorptionMw.toFixed(2)),
    acComponentsCount: sys.componentsCount,
    activeAcBranchesCount,
    overloadedCount: overloadedBranches.length,
    nearLimitCount,
    overloadedByVoltageKv,
    maxLoadingPct,
    busAngles,
    branchFlows,
    topLoadedBranches,
    overloadedBranches: overloadedBranches.sort((a, b) => b.loadingPct - a.loadingPct),
  };
}

export function runN1ContingencyDcFlow(
  graph: TexasSimulationGraph,
  outagedBranchId: string,
  options: DcPowerFlowOptions = {}
): N1ContingencyDcResult {
  const t0 = performance.now();
  const baseRes = solveTexasDcPowerFlow(graph, {
    ...options,
    outagedBranchIds: [],
  });
  const postRes = solveTexasDcPowerFlow(graph, {
    ...options,
    outagedBranchIds: [outagedBranchId],
  });

  const baseById = new Map<string, SolvedBranchFlow>();
  for (const b of baseRes.branchFlows) baseById.set(b.branchId, b);

  const outagedBase = baseById.get(outagedBranchId);
  const outagedBaseFlowMw = outagedBase?.pFlowMw ?? 0;

  const shifts: N1ContingencyShiftRow[] = [];
  const postOverloadedBranches: N1ContingencyShiftRow[] = [];
  let newOverloadsTriggeredCount = 0;

  for (const postBr of postRes.branchFlows) {
    if (postBr.branchId === outagedBranchId) continue;
    const baseBr = baseById.get(postBr.branchId);
    const baseFlowMw = baseBr?.pFlowMw ?? 0;
    const baseLoadingPct = baseBr?.loadingPct ?? 0;
    const deltaFlowMw = Number((postBr.pFlowMw - baseFlowMw).toFixed(2));
    const empiricalLodf =
      Math.abs(outagedBaseFlowMw) > 1
        ? Number((deltaFlowMw / outagedBaseFlowMw).toFixed(4))
        : 0;
    const causesNewOverload = postBr.overloaded && !(baseBr?.overloaded ?? false);
    if (causesNewOverload) newOverloadsTriggeredCount++;

    const row: N1ContingencyShiftRow = {
      branchId: postBr.branchId,
      name: postBr.name,
      voltageKv: postBr.voltageKv,
      ercotZone: postBr.ercotZone,
      baseFlowMw,
      postFlowMw: postBr.pFlowMw,
      deltaFlowMw,
      empiricalLodf,
      baseLoadingPct,
      postLoadingPct: postBr.loadingPct,
      causesNewOverload,
    };
    shifts.push(row);
    if (postBr.overloaded) postOverloadedBranches.push(row);
  }

  shifts.sort((a, b) => Math.abs(b.deltaFlowMw) - Math.abs(a.deltaFlowMw));
  postOverloadedBranches.sort((a, b) => b.postLoadingPct - a.postLoadingPct);

  return {
    outagedBranchId,
    outagedBranchName: outagedBase?.name ?? outagedBranchId,
    outagedBaseFlowMw,
    baseOverloadedCount: baseRes.overloadedCount,
    postOverloadedCount: postRes.overloadedCount,
    newOverloadsTriggeredCount,
    solveTimeMs: Number((performance.now() - t0).toFixed(3)),
    topImpactedBranches: shifts.slice(0, 20),
    postOverloadedBranches,
  };
}

export function computeDcPtdfSensitivity(
  graph: TexasSimulationGraph,
  fromBusNumber: number,
  toBusNumber: number,
  transferMw = 1000
): PtdfSensitivityResult {
  const t0 = performance.now();
  const baseMva = graph.baseMva || 100;
  const sys = prepareDcSystem(graph, []);

  const fIdx = sys.busIndexByNumber.get(fromBusNumber);
  const tIdx = sys.busIndexByNumber.get(toBusNumber);
  const bVec = new Float64Array(sys.unknownCount);

  if (fIdx !== undefined && tIdx !== undefined && sys.componentIdOfBus[fIdx] === sys.componentIdOfBus[tIdx]) {
    const fUnknown = sys.unknownIdxOfBus[fIdx];
    const tUnknown = sys.unknownIdxOfBus[tIdx];
    if (fUnknown >= 0) bVec[fUnknown] += 1.0; // 1.0 pu unit injection
    if (tUnknown >= 0) bVec[tUnknown] -= 1.0; // 1.0 pu unit withdrawal
  }

  const pcg = solveCsrPcg(
    sys.unknownCount,
    sys.rowPtr,
    sys.colIdx,
    sys.vals,
    sys.diagInv,
    bVec,
    800,
    1e-8
  );

  const angles = new Float64Array(sys.acBuses.length);
  for (let i = 0; i < sys.acBuses.length; i++) {
    const u = sys.unknownIdxOfBus[i];
    angles[i] = u >= 0 ? pcg.x[u] : 0;
  }

  const sensitivities = sys.acBranches.map((br, e) => {
    const u = sys.branchFromIdx[e];
    const v = sys.branchToIdx[e];
    const ptdf =
      u >= 0 && v >= 0 && u !== v
        ? Number(((angles[u] - angles[v]) * sys.branchBpu[e]).toFixed(4))
        : 0;
    return {
      branchId: br.branchId,
      name: br.name,
      voltageKv: br.voltageKv,
      ercotZone: br.ercotZone,
      ptdf,
      deltaMwForTransfer: Number((ptdf * transferMw).toFixed(2)),
    };
  });

  sensitivities.sort((a, b) => Math.abs(b.ptdf) - Math.abs(a.ptdf));
  void baseMva;

  return {
    fromBusNumber,
    toBusNumber,
    transferMw,
    solveTimeMs: Number((performance.now() - t0).toFixed(3)),
    iterations: pcg.iterations,
    topSensitivityBranches: sensitivities.slice(0, 20),
  };
}
