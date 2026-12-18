import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
} from 'recharts';
import {
  Activity,
  BatteryCharging,
  CheckCircle2,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_FEEDER_HOSTING_INPUT,
  evaluateFeederHosting,
  FEEDER_CLASSES,
  TEXAS_TDSPS,
  type FeederClassKv,
  type FeederHostingInput,
  type TdspId,
} from '../utils/texasDistributionFeederAndAmiHostingEngine.ts';

const FEEDER_KV_OPTIONS: FeederClassKv[] = [12.47, 24.9, 34.5];

export const DistributionFeederAndAmiLab: React.FC = () => {
  const [input, setInput] = useState<FeederHostingInput>(DEFAULT_FEEDER_HOSTING_INPUT);

  const sim = useMemo(() => evaluateFeederHosting(input), [input]);
  const selectedTdsp = useMemo(
    () => TEXAS_TDSPS.find((t) => t.id === input.tdsp) ?? TEXAS_TDSPS[0],
    [input.tdsp]
  );
  const selectedFeeder = FEEDER_CLASSES[String(input.feederKv)] ?? FEEDER_CLASSES['12.47'];

  return (
    <div className="space-y-5" data-testid="distribution-feeder-ami-lab">
      {/* Header & Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              TEXAS TDSP FEEDER VOLTAGE RISE · IEEE 1547 VOLT-VAR / VOLT-WATT · ANSI C84.1 (0.95–1.05 PU) · 96-INTERVAL AMI
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas TDSP Distribution Feeder, Reverse Power Flow &amp; Smart Meter AMI Hosting Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Co-simulate rooftop solar PV, Base Power residential BESS, and Dallas/Houston DCFC robotaxi depots across 12.47 / 24.9 / 34.5 kV feeders with IEEE 1547 smart inverters and CenterPoint GHRI reliability deltas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setInput({
                  tdsp: 'centerpoint',
                  feederKv: 24.9,
                  pvMw: 7.5,
                  bessMw: 3.0,
                  dcfcMw: 4.5,
                  voltVarEnabled: true,
                  voltWattEnabled: true,
                  ghriHardeningPct: 65,
                  minLoadFrac: 0.25,
                })
              }
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 inline-flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Houston GHRI + Robotaxi Preset
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_FEEDER_HOSTING_INPUT)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* TDSP Selector & Feeder kV */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/10 text-xs">
          <div className="lg:col-span-8 flex flex-wrap gap-1.5">
            {TEXAS_TDSPS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, tdsp: t.id as TdspId }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.tdsp === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <div className="lg:col-span-4 flex items-center justify-end gap-1.5 font-mono">
            {FEEDER_KV_OPTIONS.map((kv) => (
              <button
                key={kv}
                type="button"
                onClick={() => setInput((p) => ({ ...p, feederKv: kv }))}
                className={`px-2.5 py-1.5 rounded ${
                  input.feederKv === kv ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {kv} kV
              </button>
            ))}
          </div>
        </div>

        {/* Sliders & IEEE 1547 Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Rooftop / DG PV</span>
              <span className="font-mono text-amber-300 font-bold">{input.pvMw.toFixed(1)} MW</span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={0.5}
              value={input.pvMw}
              onChange={(e) => setInput((p) => ({ ...p, pvMw: Number(e.target.value) }))}
              aria-label="Rooftop PV MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Res. BESS (Base Power)</span>
              <span className="font-mono text-emerald-300 font-bold">{input.bessMw.toFixed(1)} MW</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={input.bessMw}
              onChange={(e) => setInput((p) => ({ ...p, bessMw: Number(e.target.value) }))}
              aria-label="Residential BESS MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">DCFC / Robotaxi Depot</span>
              <span className="font-mono text-sky-300 font-bold">{input.dcfcMw.toFixed(1)} MW</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={input.dcfcMw}
              onChange={(e) => setInput((p) => ({ ...p, dcfcMw: Number(e.target.value) }))}
              aria-label="DCFC Robotaxi Depot MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">GHRI / Undergrounding</span>
              <span className="font-mono text-purple-300 font-bold">{input.ghriHardeningPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.ghriHardeningPct}
              onChange={(e) => setInput((p) => ({ ...p, ghriHardeningPct: Number(e.target.value) }))}
              aria-label="GHRI Hardening percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-col justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, voltVarEnabled: !p.voltVarEnabled }))}
              className={`px-2 py-1 rounded font-mono text-[10px] border ${
                input.voltVarEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              IEEE 1547 Volt-VAR: {input.voltVarEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, voltWattEnabled: !p.voltWattEnabled }))}
              className={`px-2 py-1 rounded font-mono text-[10px] border ${
                input.voltWattEnabled
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              IEEE 1547 Volt-Watt: {input.voltWattEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.status === 'WITHIN_ANSI_C84_1' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              ANSI C84.1 Voltage Range
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.status === 'WITHIN_ANSI_C84_1' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.minHourVoltagePu.toFixed(3)}–{sim.maxHourVoltagePu.toFixed(3)} pu
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.violationHours} violation hrs · {sim.reversePowerHours} reverse-flow hrs
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Sun className="w-3.5 h-3.5 text-orange-400" />
              Strict Hosting Capacity
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.hostingCapacityMwStrict.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              +{sim.smartInverterHostingGainPct.toFixed(0)}% vs legacy ({sim.hostingCapacityMwNoSmartInverter.toFixed(1)} MW)
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Substation Xfmr Peak Loading
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {Math.max(sim.noonMinLoad.xfmrLoadingPct, sim.eveningPeak.xfmrLoadingPct).toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              {selectedFeeder.substationXfmrMva} MVA bank · {selectedFeeder.lengthMiles} mi feeder
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              {selectedTdsp.name} SAIDI / SAIFI
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.saidiMinPost.toFixed(1)} min
            </div>
            <div className="text-[10px] text-zinc-500">
              -{sim.saidiDeltaMin.toFixed(1)} min vs {sim.saidiMinBase} min · SAIFI {sim.saifiPost.toFixed(2)}
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour ANSI C84.1 Voltage Profile + Noon vs Evening Snapshots */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <BatteryCharging className="w-4 h-4 text-orange-400" />
            24-Hour Feeder End-of-Line Voltage (pu) &amp; Substation Net Load (MW)
          </h3>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={3} />
                <YAxis yAxisId="pu" tick={{ fill: '#ff6b00', fontSize: 10 }} domain={[0.92, 1.08]} />
                <YAxis yAxisId="mw" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" MW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine yAxisId="pu" y={1.05} stroke="#ef4444" strokeDasharray="3 3" />
                <ReferenceLine yAxisId="pu" y={0.95} stroke="#f59e0b" strokeDasharray="3 3" />
                <Bar yAxisId="mw" dataKey="netSubstationMw" name="Net Substation MW" fill="#38bdf8" />
                <Line yAxisId="pu" type="monotone" dataKey="endVoltagePu" name="End Voltage (pu)" stroke="#ff6b00" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Noon Min-Load vs. Evening Peak AMI Snapshots ({sim.amiIntervalsPerDay}×15m/day)
          </h3>
          <div className="space-y-3">
            {[sim.noonMinLoad, sim.eveningPeak].map((snap) => (
              <div key={snap.label} className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{snap.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                      snap.voltageViolation === 'NONE'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-red-500/15 text-red-300 border-red-500/35'
                    }`}
                  >
                    {snap.endVoltagePu.toFixed(3)} pu · {snap.voltageViolation}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-zinc-300 pt-1">
                  <div>Load: {snap.loadMw.toFixed(1)} MW</div>
                  <div>PV: {snap.pvActiveMw.toFixed(1)} MW</div>
                  <div>DCFC: {snap.dcfcMw.toFixed(1)} MW</div>
                  <div>BESS: {snap.bessDischargeMw.toFixed(1)} MW</div>
                  <div>Q Abs: {snap.qAbsorbedMvar.toFixed(2)} MVAr</div>
                  <div>Net Sub: {snap.netSubstationMw.toFixed(1)} MW</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DistributionFeederAndAmiLab;
