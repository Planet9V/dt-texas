import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CloudCog,
  DollarSign,
  Factory,
  Flame,
  Gauge,
  RotateCcw,
  Sun,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_DAC_INDUSTRIAL_INPUT,
  simulateDacAndIndustrialLoad,
  TEXAS_INDUSTRIAL_FLEX_SECTORS,
  type DacIndustrialInput,
  type DacPowerSupplyMode,
  type DacSequestration,
  type DacThermalSource,
} from '../utils/texasDirectAirCaptureAndIndustrialLoadEngine.ts';

const POWER_MODES: { id: DacPowerSupplyMode; label: string }[] = [
  { id: 'wholesale_merchant', label: 'Wholesale Merchant' },
  { id: 'btm_solar_bess_hybrid', label: 'BTM Solar + BESS Hybrid' },
  { id: 'ppa_firmed', label: '24/7 Firmed PPA' },
];

export const DacAndIndustrialFlexLab: React.FC = () => {
  const [input, setInput] = useState<DacIndustrialInput>(DEFAULT_DAC_INDUSTRIAL_INPUT);

  const sim = useMemo(() => simulateDacAndIndustrialLoad(input), [input]);

  const costBreakdownChart = useMemo(
    () => [
      { name: 'Electric Energy', usdPerT: sim.energyCostUsdPerT, fill: '#38bdf8' },
      { name: 'Thermal Calciner', usdPerT: sim.thermalCostUsdPerT, fill: '#f59e0b' },
      { name: 'Capex / Opex', usdPerT: sim.capexOpexUsdPerT, fill: '#a855f7' },
      {
        name: '45Q Net Cost',
        usdPerT: Math.max(0, sim.netCostAfter45QUsdPerT),
        fill: sim.netCostAfter45QUsdPerT <= 250 ? '#10b981' : '#ef4444',
      },
    ],
    [sim]
  );

  const sectorChartData = useMemo(
    () =>
      sim.sectorResponses.map((r) => {
        const spec = TEXAS_INDUSTRIAL_FLEX_SECTORS.find((s) => s.id === r.id);
        return {
          name: r.name.replace('Gulf Coast ', '').replace(' (Gulf Coast)', ''),
          baseMw: spec?.baseLoadMw ?? 0,
          curtailedMw: r.curtailedMw,
          valueUsdM: r.valueUsdM,
        };
      }),
    [sim.sectorResponses]
  );

  return (
    <div className="space-y-5" data-testid="dac-industrial-flex-lab">
      {/* Header & Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <CloudCog className="w-3.5 h-3.5" />
              1POINTFIVE STRATOS DAC (ECTOR CO.) · 45Q TAX CREDIT · GULF COAST INDUSTRIAL CURTAILMENT
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Permian Direct Air Capture (DAC) &amp; Industrial Electro-Thermal Flexibility Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Co-simulate liquid-alkali DAC electrical + calciner thermal demand, BTM Solar+BESS firming, EOR compression, 45Q capture economics, and Gulf Coast chlor-alkali/refining/ammonia scarcity curtailment.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setInput({
                  ...DEFAULT_DAC_INDUSTRIAL_INPUT,
                  powerMode: 'btm_solar_bess_hybrid',
                  btmSolarMw: 420,
                  btmBessMwh: 1200,
                  fourCpShavingEnabled: true,
                  thermalSource: 'electric_calciner',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 inline-flex items-center gap-1"
            >
              <Sun className="w-3.5 h-3.5" />
              Stratos + BTM Solar/BESS Preset
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_DAC_INDUSTRIAL_INPUT)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Mode & Toggles */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/10 text-xs">
          <div className="lg:col-span-5 flex flex-wrap gap-1.5 items-center">
            {POWER_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, powerMode: m.id }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.powerMode === m.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 flex flex-wrap gap-2 items-center justify-end">
            <div className="inline-flex gap-1 font-mono">
              {(['gas_calciner', 'electric_calciner'] as DacThermalSource[]).map((ts) => (
                <button
                  key={ts}
                  type="button"
                  onClick={() => setInput((p) => ({ ...p, thermalSource: ts }))}
                  className={`px-2.5 py-1.5 rounded ${
                    input.thermalSource === ts ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {ts === 'gas_calciner' ? 'Gas Calciner' : 'Electric Calciner'}
                </button>
              ))}
            </div>
            <div className="inline-flex gap-1 font-mono">
              {(['saline_class_vi', 'eor_utilization'] as DacSequestration[]).map((seq) => (
                <button
                  key={seq}
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      sequestration: seq,
                      q45CreditUsdPerT: seq === 'saline_class_vi' ? 180 : 130,
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded ${
                    input.sequestration === seq ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {seq === 'saline_class_vi' ? 'Class VI ($180 45Q)' : 'Permian EOR ($130 45Q)'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, fourCpShavingEnabled: !p.fourCpShavingEnabled }))}
              className={`px-2.5 py-1.5 rounded font-mono border ${
                input.fourCpShavingEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              4CP Shaving: {input.fourCpShavingEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">DAC Nameplate</span>
              <span className="font-mono text-orange-400 font-bold">{input.dacCapacityKtYr} kt/yr</span>
            </div>
            <input
              type="range"
              min={100}
              max={1000}
              step={50}
              value={input.dacCapacityKtYr}
              onChange={(e) => setInput((p) => ({ ...p, dacCapacityKtYr: Number(e.target.value) }))}
              aria-label="DAC nameplate kt/yr"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">BTM Solar / BESS</span>
              <span className="font-mono text-sky-400 font-bold">
                {input.btmSolarMw} MW / {input.btmBessMwh} MWh
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={600}
              step={30}
              value={input.btmSolarMw}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  btmSolarMw: Number(e.target.value),
                  btmBessMwh: Number(e.target.value) * 3,
                }))
              }
              aria-label="BTM Solar MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Scarcity LMP</span>
              <span className="font-mono text-red-400 font-bold">${input.scarcityLmpUsdMwh}/MWh</span>
            </div>
            <input
              type="range"
              min={100}
              max={5000}
              step={100}
              value={input.scarcityLmpUsdMwh}
              onChange={(e) => setInput((p) => ({ ...p, scarcityLmpUsdMwh: Number(e.target.value) }))}
              aria-label="Scarcity LMP USD/MWh"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Industrial Flex Share</span>
              <span className="font-mono text-emerald-400 font-bold">{input.industrialFlexSharePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={5}
              value={input.industrialFlexSharePct}
              onChange={(e) => setInput((p) => ({ ...p, industrialFlexSharePct: Number(e.target.value) }))}
              aria-label="Industrial flex share percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              Total DAC + EOR Electric
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.totalElectricMwAvg.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.btmCoveragePct.toFixed(0)}% BTM covered · {sim.dacThermalMwthAvg.toFixed(1)} MWth gas
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              Net Cost After 45Q
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${sim.netCostAfter45QUsdPerT.toFixed(0)}/t-CO2
            </div>
            <div className="text-[10px] text-zinc-500">
              Gross ${sim.grossCostUsdPerT.toFixed(0)} · Eff {sim.netCaptureEfficiencyPct.toFixed(0)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              Scarcity &amp; 4CP Savings
            </div>
            <div className="text-lg font-bold font-mono text-amber-400 tabular-nums">
              ${(sim.scarcityAvoidedUsdM + sim.fourCpSavingsUsdM).toFixed(1)}M/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              Unhedged exposure: ${sim.scarcityExposureUsdM.toFixed(1)}M/yr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Factory className="w-3.5 h-3.5 text-purple-400" />
              Gulf Coast Curtailed
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.industrialCurtailedAtScarcityMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              ${sim.industrialValueUsdM.toFixed(1)}M/yr response value
            </div>
          </div>
        </div>
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            DAC Levelized Capture Cost Stack ($/t-CO2)
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costBreakdownChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="$" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="usdPerT" name="$/t-CO2" radius={[4, 4, 0, 0]}>
                  {costBreakdownChart.map((row, idx) => (
                    <Cell key={idx} fill={row.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Factory className="w-4 h-4 text-emerald-400" />
            Gulf Coast Industrial Curtailment Response at ${input.scarcityLmpUsdMwh}/MWh
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectorChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="baseMw" name="Base Load (MW)" fill="#52525b" />
                <Bar dataKey="curtailedMw" name="Curtailed @ Scarcity (MW)" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DacAndIndustrialFlexLab;
