import type { Server as HttpServer } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  SubstationAlert,
  SubstationTelemetryPayload,
  SubstationTelemetrySample,
  SubstationTelemetryState,
  TelemetryThresholds,
} from '../src/types.ts';

interface DbSubstationRow {
  id: string;
  name: string;
  category: string;
  ercot_zone: string;
  county: string;
  lat: number;
  lon: number;
  voltage_kv: number | null;
  capacity_mw: number | null;
  operator: string;
}

interface ActiveDrill {
  type: 'under_frequency' | 'over_frequency' | 'voltage_sag' | 'voltage_swell';
  substationId: string | null; // null = ERCOT-wide frequency event
  startedAtMs: number;
  expiresAtMs: number;
}

interface InternalSubstationRuntime {
  meta: {
    substationId: string;
    name: string;
    ercotZone: string;
    county: string;
    operator: string;
    category: string;
    lat: number;
    lon: number;
    nominalKv: number;
  };
  baseLoadPct: number;
  baseMw: number;
  baseMvar: number;
  basePhaseDeg: number;
  baseTempC: number;
  localFreqBiasMhz: number;
  localVoltBiasPct: number;
  phaseSeed: number;
  lastFreqHz: number;
  history: SubstationTelemetrySample[];
  status: 'normal' | 'warning' | 'critical';
  freqStatus: 'normal' | 'warning' | 'critical';
  voltStatus: 'normal' | 'warning' | 'critical';
}

const MAX_WATCHED_SUBSTATIONS = 60;
const MAX_HISTORY_POINTS = 60;
const MAX_ALERTS_RETAINED = 150;
const MAX_WS_CLIENTS = 100;
const MAX_WS_PAYLOAD_BYTES = 16 * 1024;
const TICK_INTERVAL_MS = 1500;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

function formatClock(date: Date): string {
  return date.toTimeString().slice(0, 8);
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 10000) / 10000;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export class SubstationTelemetryEngine {
  private db: DatabaseSync;
  private wss: WebSocketServer | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private watched = new Map<string, InternalSubstationRuntime>();
  private alerts = new Map<string, SubstationAlert>();
  private activeKeyBySubMetric = new Map<string, string>(); // `${subId}:${metric}` -> alertId
  private activeDrills: ActiveDrill[] = [];

  private thresholds: TelemetryThresholds = {
    freqWarnMhz: 35,
    freqCritMhz: 60,
    voltWarnPct: 3.5,
    voltCritPct: 5.0,
  };

  private systemFreqHz = 60.0;
  private tickCount = 0;
  private ercotCoupling = {
    live: false,
    demandMw: 54820,
    prcMw: 9420,
    eeaLevel: 0,
    gridState: 'normal',
    telemetryMode: 'ERCOT-Coupled Bus Model (Private SCADA/PMU NERC CIP Restricted)',
    updatedAt: new Date().toISOString(),
  };

  constructor(db: DatabaseSync) {
    this.db = db;
    this.seedInitialWatchlist();
  }

  public applyLiveErcotContext(ctx: {
    live: boolean;
    demandMw: number;
    prcMw: number;
    eeaLevel: number;
    gridState: string;
  }): void {
    this.ercotCoupling = {
      live: ctx.live,
      demandMw: ctx.demandMw,
      prcMw: ctx.prcMw,
      eeaLevel: ctx.eeaLevel,
      gridState: ctx.gridState,
      telemetryMode: ctx.live
        ? 'Live ERCOT PRC/Demand Coupled Bus Model (Private Bus PMU NERC CIP Restricted)'
        : 'Baseline ERCOT Bus Model (Eco / Offline Standby)',
      updatedAt: new Date().toISOString(),
    };
  }

  private querySubstationRow(substationId: string): DbSubstationRow | undefined {
    if (!VALID_ID_RE.test(substationId)) return undefined;
    return this.db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, operator
         FROM fixed_assets
         WHERE id = ? AND category IN ('substation', 'dc_tie')`
      )
      .get(substationId) as DbSubstationRow | undefined;
  }

  private seedInitialWatchlist(): void {
    // Load 24 flagship Texas transmission substations & HVDC ties spanning all voltage tiers & ERCOT/SPP/MISO/WECC zones
    const rows = this.db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, operator
         FROM fixed_assets
         WHERE category IN ('substation', 'dc_tie')
         ORDER BY
           CASE
             WHEN id IN ('tx-sub-odessa','tx-sub-venus','tx-shared-ercot-taylor-occ','tx-shared-345-clear-crossing','tx-shared-345-singleton','tx-shared-syncon-panhandle-wind','tx-shared-syncon-rio-grande','tx-shared-dctie-east-welsh','tx-shared-dctie-north-oklaunion','tx-shared-dctie-laredo-vft','tx-gt-brazos-hq','tx-gt-lcra-occ','tx-gt-stec-nursery','tx-gt-gsec-amarillo') THEN 0
             WHEN wave <= 15 THEN 1
             ELSE 2
           END ASC,
           COALESCE(voltage_kv, 138) DESC,
           COALESCE(capacity_mw, 0) DESC
         LIMIT 24`
      )
      .all() as unknown as DbSubstationRow[];

    for (const row of rows) {
      this.registerSubstationRuntime(row, true);
    }

    // Seed one subtle real-time West Texas / Panhandle voltage watch event at boot so operators immediately see alert mechanics in action
    const odessa = this.watched.get('tx-sub-odessa') || Array.from(this.watched.values())[0];
    if (odessa) {
      this.activeDrills.push({
        type: 'voltage_sag',
        substationId: odessa.meta.substationId,
        startedAtMs: Date.now() - 3000,
        expiresAtMs: Date.now() + 20_000,
      });
    }
    // Run one immediate evaluation tick so initial statuses & alerts are populated
    this.runTick(false);
  }

  private registerSubstationRuntime(row: DbSubstationRow, backfillHistory: boolean): InternalSubstationRuntime {
    const existing = this.watched.get(row.id);
    if (existing) return existing;

    const seed = hashSeed(row.id);
    const nominalKv = row.voltage_kv && row.voltage_kv >= 60 ? Number(row.voltage_kv) : 138;
    const isEhv = nominalKv >= 345;
    const baseLoadPct = 52 + seed * 28;
    const baseMw = isEhv ? Math.round(420 + seed * 980) : Math.round(85 + seed * 240);
    const baseMvar = Math.round((seed - 0.45) * (isEhv ? 180 : 55));
    const basePhaseDeg = Number((-28 + seed * 46).toFixed(1));
    const baseTempC = Number((54 + seed * 20).toFixed(1));

    const runtime: InternalSubstationRuntime = {
      meta: {
        substationId: row.id,
        name: row.name,
        ercotZone: row.ercot_zone,
        county: row.county,
        operator: row.operator,
        category: row.category,
        lat: Number(row.lat),
        lon: Number(row.lon),
        nominalKv,
      },
      baseLoadPct,
      baseMw,
      baseMvar,
      basePhaseDeg,
      baseTempC,
      localFreqBiasMhz: (seed - 0.5) * 8,
      localVoltBiasPct: (seed - 0.5) * 1.8,
      phaseSeed: seed * Math.PI * 2,
      lastFreqHz: 60.0,
      history: [],
      status: 'normal',
      freqStatus: 'normal',
      voltStatus: 'normal',
    };

    if (backfillHistory) {
      const nowMs = Date.now();
      for (let i = 34; i >= 1; i--) {
        const ts = new Date(nowMs - i * TICK_INTERVAL_MS);
        const sample = this.computeSample(runtime, ts, this.tickCount - i, false);
        runtime.history.push(sample);
        runtime.lastFreqHz = sample.frequencyHz;
      }
    }

    this.watched.set(row.id, runtime);
    return runtime;
  }

  private computeSample(
    rt: InternalSubstationRuntime,
    atDate: Date,
    stepIdx: number,
    includeDrills: boolean
  ): SubstationTelemetrySample {
    const t = stepIdx * 0.28;
    // Slow synchronous ERCOT area oscillation + minor micro-drift
    const areaWaveMhz =
      Math.sin(t * 0.45) * 14 +
      Math.cos(t * 0.19) * 8 +
      Math.sin(t * 1.15) * 3.5;

    // West TX / Panhandle low-inertia corridors have slightly wider electromechanical mode amplitude
    const inertiaFactor =
      rt.meta.ercotZone === 'PANHANDLE' || rt.meta.ercotZone === 'WEST' ? 1.25 : 0.92;
    const localWaveMhz =
      rt.localFreqBiasMhz + Math.sin(t * 0.9 + rt.phaseSeed) * 6.5 * inertiaFactor;

    let drillFreqMhz = 0;
    let drillVoltPct = 0;
    const nowMs = atDate.getTime();

    if (includeDrills) {
      for (const drill of this.activeDrills) {
        if (nowMs > drill.expiresAtMs) continue;
        const progress = clamp((nowMs - drill.startedAtMs) / 4000, 0, 1);
        const remaining = clamp((drill.expiresAtMs - nowMs) / 4000, 0, 1);
        const envelope = Math.min(progress, remaining);
        const targetsThis = drill.substationId === null || drill.substationId === rt.meta.substationId;

        if (drill.type === 'under_frequency' && targetsThis) {
          // ERCOT synchronous event impacts target station most strongly & couples across ERCOT
          const coupling = drill.substationId === rt.meta.substationId ? 1.0 : 0.78;
          drillFreqMhz -= (84 + Math.sin(t * 2.1) * 9) * envelope * coupling;
          drillVoltPct -= 2.1 * envelope * coupling;
        } else if (drill.type === 'over_frequency' && targetsThis) {
          const coupling = drill.substationId === rt.meta.substationId ? 1.0 : 0.78;
          drillFreqMhz += (72 + Math.cos(t * 1.8) * 7) * envelope * coupling;
          drillVoltPct += 1.6 * envelope * coupling;
        } else if (drill.type === 'voltage_sag' && drill.substationId === rt.meta.substationId) {
          drillVoltPct -= (6.2 + Math.sin(t * 1.9) * 0.45) * envelope;
          drillFreqMhz -= 14 * envelope;
        } else if (drill.type === 'voltage_swell' && drill.substationId === rt.meta.substationId) {
          drillVoltPct += (5.9 + Math.cos(t * 1.6) * 0.4) * envelope;
          drillFreqMhz += 10 * envelope;
        }
      }
    }

    const totalDevMhz = Number((areaWaveMhz + localWaveMhz + drillFreqMhz).toFixed(1));
    const frequencyHz = Number((60.0 + totalDevMhz / 1000).toFixed(4));
    const rocofHzPerSec = Number(
      (((frequencyHz - rt.lastFreqHz) / (TICK_INTERVAL_MS / 1000))).toFixed(4)
    );

    const voltOscPct =
      rt.localVoltBiasPct +
      Math.sin(t * 0.52 + rt.phaseSeed) * 1.15 +
      Math.cos(t * 1.3 + rt.phaseSeed) * 0.35 +
      drillVoltPct;
    const voltageDeviationPct = Number(clamp(voltOscPct, -12, 12).toFixed(2));
    const voltagePu = Number((1.0 + voltageDeviationPct / 100).toFixed(4));
    const voltageKv = Number((rt.meta.nominalKv * voltagePu).toFixed(2));

    const loadDrift = Math.sin(t * 0.35 + rt.phaseSeed) * 4.5 + (drillVoltPct < -3 ? 11 : 0);
    const busLoadPct = Number(clamp(rt.baseLoadPct + loadDrift, 12, 106).toFixed(1));
    const activePowerMw = Number((rt.baseMw * (busLoadPct / rt.baseLoadPct)).toFixed(1));
    const reactivePowerMvar = Number(
      (rt.baseMvar + (1.0 - voltagePu) * (rt.meta.nominalKv >= 345 ? 1900 : 620)).toFixed(1)
    );
    const phaseAngleDeg = Number(
      (rt.basePhaseDeg + Math.sin(t * 0.6 + rt.phaseSeed) * 2.4 + (drillFreqMhz < -40 ? -6.5 : 0)).toFixed(2)
    );
    const transformerTempC = Number(
      clamp(rt.baseTempC + (busLoadPct - rt.baseLoadPct) * 0.42, 34, 112).toFixed(1)
    );

    return {
      timestamp: atDate.toISOString(),
      timeLabel: formatClock(atDate),
      frequencyHz,
      freqDeviationMhz: totalDevMhz,
      rocofHzPerSec,
      voltageKv,
      voltagePu,
      voltageDeviationPct,
      activePowerMw,
      reactivePowerMvar,
      phaseAngleDeg,
      busLoadPct,
      transformerTempC,
    };
  }

  private evaluateMetricAlert(
    rt: InternalSubstationRuntime,
    metric: 'frequency' | 'voltage',
    sample: SubstationTelemetrySample,
    nowIso: string
  ): 'normal' | 'warning' | 'critical' {
    const subId = rt.meta.substationId;
    const key = `${subId}:${metric}`;
    const absVal =
      metric === 'frequency'
        ? Math.abs(sample.freqDeviationMhz)
        : Math.abs(sample.voltageDeviationPct);

    const warnLimit =
      metric === 'frequency' ? this.thresholds.freqWarnMhz : this.thresholds.voltWarnPct;
    const critLimit =
      metric === 'frequency' ? this.thresholds.freqCritMhz : this.thresholds.voltCritPct;

    let severity: 'normal' | 'warning' | 'critical' = 'normal';
    if (absVal >= critLimit) severity = 'critical';
    else if (absVal >= warnLimit) severity = 'warning';

    const existingAlertId = this.activeKeyBySubMetric.get(key);
    const existingAlert = existingAlertId ? this.alerts.get(existingAlertId) : undefined;

    if (severity === 'normal') {
      // Clear active/acknowledged alert once recovered cleanly below 85% of warning threshold (hysteresis)
      if (existingAlert && existingAlert.status !== 'cleared' && absVal < warnLimit * 0.85) {
        existingAlert.status = 'cleared';
        existingAlert.updatedAt = nowIso;
        this.activeKeyBySubMetric.delete(key);
      }
      return 'normal';
    }

    const direction: 'high' | 'low' =
      metric === 'frequency'
        ? sample.freqDeviationMhz >= 0
          ? 'high'
          : 'low'
        : sample.voltageDeviationPct >= 0
          ? 'high'
          : 'low';

    const measuredValue = metric === 'frequency' ? sample.frequencyHz : sample.voltageKv;
    const unit = metric === 'frequency' ? 'Hz' : 'kV';
    const deviationValue =
      metric === 'frequency' ? sample.freqDeviationMhz : sample.voltageDeviationPct;
    const sign = deviationValue >= 0 ? '+' : '';
    const deviationLabel =
      metric === 'frequency'
        ? `${sign}${deviationValue.toFixed(1)} mHz`
        : `${sign}${deviationValue.toFixed(2)}% (${sample.voltagePu.toFixed(3)} pu)`;
    const thresholdLabel =
      metric === 'frequency'
        ? `±${severity === 'critical' ? critLimit : warnLimit} mHz`
        : `±${(severity === 'critical' ? critLimit : warnLimit).toFixed(1)}%`;

    const message =
      metric === 'frequency'
        ? `${direction === 'low' ? 'Under-frequency' : 'Over-frequency'} excursion at ${rt.meta.name}: ${sample.frequencyHz.toFixed(3)} Hz (${deviationLabel})`
        : `${direction === 'low' ? 'Under-voltage sag' : 'Over-voltage swell'} on ${rt.meta.nominalKv} kV bus at ${rt.meta.name}: ${sample.voltageKv.toFixed(1)} kV (${deviationLabel})`;

    if (existingAlert && existingAlert.status !== 'cleared') {
      // Escalate severity if moving from warning -> critical; keep acknowledged state unless escalated
      if (existingAlert.severity === 'warning' && severity === 'critical') {
        existingAlert.severity = 'critical';
        existingAlert.status = 'active';
        existingAlert.acknowledgedAt = null;
      }
      existingAlert.measuredValue = measuredValue;
      existingAlert.deviationValue = deviationValue;
      existingAlert.deviationLabel = deviationLabel;
      existingAlert.thresholdLabel = thresholdLabel;
      existingAlert.message = message;
      existingAlert.updatedAt = nowIso;
    } else {
      const id = `alrt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const alert: SubstationAlert = {
        id,
        substationId: subId,
        substationName: rt.meta.name,
        ercotZone: rt.meta.ercotZone,
        nominalKv: rt.meta.nominalKv,
        metric,
        direction,
        severity,
        measuredValue,
        unit,
        deviationValue,
        deviationLabel,
        thresholdLabel,
        message,
        status: 'active',
        triggeredAt: nowIso,
        updatedAt: nowIso,
        acknowledgedAt: null,
      };
      this.alerts.set(id, alert);
      this.activeKeyBySubMetric.set(key, id);
      this.pruneOldAlerts();
    }

    return severity;
  }

  private pruneOldAlerts(): void {
    if (this.alerts.size <= MAX_ALERTS_RETAINED) return;
    const sorted = Array.from(this.alerts.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    const keepIds = new Set(sorted.slice(0, MAX_ALERTS_RETAINED).map((a) => a.id));
    for (const id of this.alerts.keys()) {
      if (!keepIds.has(id)) this.alerts.delete(id);
    }
  }

  private runTick(shouldBroadcast = true): void {
    this.tickCount += 1;
    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    // Remove expired drills
    this.activeDrills = this.activeDrills.filter((d) => d.expiresAtMs > nowMs);

    let freqSum = 0;
    let freqCount = 0;

    for (const rt of this.watched.values()) {
      const sample = this.computeSample(rt, now, this.tickCount, true);
      rt.lastFreqHz = sample.frequencyHz;
      rt.history.push(sample);
      if (rt.history.length > MAX_HISTORY_POINTS) {
        rt.history.shift();
      }

      rt.freqStatus = this.evaluateMetricAlert(rt, 'frequency', sample, nowIso);
      rt.voltStatus = this.evaluateMetricAlert(rt, 'voltage', sample, nowIso);
      rt.status =
        rt.freqStatus === 'critical' || rt.voltStatus === 'critical'
          ? 'critical'
          : rt.freqStatus === 'warning' || rt.voltStatus === 'warning'
            ? 'warning'
            : 'normal';

      freqSum += sample.frequencyHz;
      freqCount += 1;
    }

    this.systemFreqHz = freqCount > 0 ? Number((freqSum / freqCount).toFixed(4)) : 60.0;

    if (shouldBroadcast) {
      this.broadcast({
        type: 'telemetry:tick',
        payload: this.getSnapshot(),
      });
    }
  }

  public getSnapshot(): SubstationTelemetryPayload {
    const activeAlerts = Array.from(this.alerts.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    const activeBySub = new Map<string, number>();
    for (const a of activeAlerts) {
      if (a.status === 'active') {
        activeBySub.set(a.substationId, (activeBySub.get(a.substationId) || 0) + 1);
      }
    }

    const nowMs = Date.now();
    const substations: SubstationTelemetryState[] = Array.from(this.watched.values()).map((rt) => {
      const latest =
        rt.history[rt.history.length - 1] || this.computeSample(rt, new Date(), this.tickCount, false);
      const drill = this.activeDrills.find(
        (d) => d.expiresAtMs > nowMs && (d.substationId === null || d.substationId === rt.meta.substationId)
      );
      return {
        ...rt.meta,
        status: rt.status,
        freqStatus: rt.freqStatus,
        voltStatus: rt.voltStatus,
        activeAlertCount: activeBySub.get(rt.meta.substationId) || 0,
        latest,
        history: rt.history,
        activeDrill: drill ? drill.type : null,
      };
    });

    // Sort: critical first, then warning, then highest voltage kV
    const rank = { critical: 0, warning: 1, normal: 2 };
    substations.sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return b.nominalKv - a.nominalKv || a.name.localeCompare(b.name);
    });

    return {
      serverTime: new Date().toISOString(),
      systemFrequencyHz: this.systemFreqHz,
      connectedClients: this.wss ? this.wss.clients.size : 0,
      thresholds: { ...this.thresholds },
      substations,
      alerts: activeAlerts,
      ercotCoupling: { ...this.ercotCoupling },
    };
  }

  public watchSubstation(substationId: string): { ok: boolean; error?: string; substation?: SubstationTelemetryState } {
    if (!VALID_ID_RE.test(substationId)) {
      return { ok: false, error: 'Invalid substation identifier.' };
    }
    const existing = this.watched.get(substationId);
    if (existing) {
      const snap = this.getSnapshot();
      return { ok: true, substation: snap.substations.find((s) => s.substationId === substationId) };
    }
    if (this.watched.size >= MAX_WATCHED_SUBSTATIONS) {
      return { ok: false, error: `Watchlist limit reached (${MAX_WATCHED_SUBSTATIONS} substations). Remove a station first.` };
    }
    const row = this.querySubstationRow(substationId);
    if (!row) {
      return { ok: false, error: 'Substation not found in Texas transmission registry.' };
    }
    this.registerSubstationRuntime(row, true);
    this.runTick(false);
    const snap = this.getSnapshot();
    this.broadcast({ type: 'watchlist:updated', payload: snap });
    return { ok: true, substation: snap.substations.find((s) => s.substationId === substationId) };
  }

  public unwatchSubstation(substationId: string): { ok: boolean; error?: string } {
    if (!VALID_ID_RE.test(substationId)) {
      return { ok: false, error: 'Invalid substation identifier.' };
    }
    if (this.watched.size <= 1) {
      return { ok: false, error: 'At least one monitored substation must remain active.' };
    }
    this.watched.delete(substationId);
    this.broadcast({ type: 'watchlist:updated', payload: this.getSnapshot() });
    return { ok: true };
  }

  public acknowledgeAlert(alertId: string): { ok: boolean; error?: string } {
    if (!VALID_ID_RE.test(alertId)) {
      return { ok: false, error: 'Invalid alert identifier.' };
    }
    const alert = this.alerts.get(alertId);
    if (!alert) return { ok: false, error: 'Alert not found.' };
    if (alert.status === 'active') {
      alert.status = 'acknowledged';
      alert.acknowledgedAt = new Date().toISOString();
      alert.updatedAt = alert.acknowledgedAt;
      this.broadcast({ type: 'alert:updated', payload: this.getSnapshot() });
    }
    return { ok: true };
  }

  public acknowledgeAllAlerts(): { ok: boolean; count: number } {
    const nowIso = new Date().toISOString();
    let count = 0;
    for (const alert of this.alerts.values()) {
      if (alert.status === 'active') {
        alert.status = 'acknowledged';
        alert.acknowledgedAt = nowIso;
        alert.updatedAt = nowIso;
        count += 1;
      }
    }
    if (count > 0) {
      this.broadcast({ type: 'alert:updated', payload: this.getSnapshot() });
    }
    return { ok: true, count };
  }

  public updateThresholds(input: Partial<TelemetryThresholds>): {
    ok: boolean;
    error?: string;
    thresholds?: TelemetryThresholds;
  } {
    const fw = input.freqWarnMhz !== undefined ? Number(input.freqWarnMhz) : this.thresholds.freqWarnMhz;
    const fc = input.freqCritMhz !== undefined ? Number(input.freqCritMhz) : this.thresholds.freqCritMhz;
    const vw = input.voltWarnPct !== undefined ? Number(input.voltWarnPct) : this.thresholds.voltWarnPct;
    const vc = input.voltCritPct !== undefined ? Number(input.voltCritPct) : this.thresholds.voltCritPct;

    if (![fw, fc, vw, vc].every((n) => Number.isFinite(n))) {
      return { ok: false, error: 'Threshold values must be finite numbers.' };
    }
    const freqWarnMhz = Number(clamp(fw, 10, 200).toFixed(1));
    const freqCritMhz = Number(clamp(fc, Math.max(20, freqWarnMhz + 5), 500).toFixed(1));
    const voltWarnPct = Number(clamp(vw, 1.0, 8.0).toFixed(2));
    const voltCritPct = Number(clamp(vc, Math.max(2.0, voltWarnPct + 0.5), 12.0).toFixed(2));

    this.thresholds = { freqWarnMhz, freqCritMhz, voltWarnPct, voltCritPct };
    this.runTick(false);
    this.broadcast({ type: 'thresholds:updated', payload: this.getSnapshot() });
    return { ok: true, thresholds: { ...this.thresholds } };
  }

  public triggerDrill(
    drillType: string,
    substationId?: string | null
  ): { ok: boolean; error?: string } {
    const allowed = new Set(['under_frequency', 'over_frequency', 'voltage_sag', 'voltage_swell', 'clear']);
    if (!allowed.has(drillType)) {
      return { ok: false, error: 'Unsupported disturbance drill type.' };
    }
    if (drillType === 'clear') {
      this.activeDrills = [];
      this.runTick(true);
      return { ok: true };
    }

    let targetId: string | null = null;
    if (substationId) {
      if (!VALID_ID_RE.test(substationId)) {
        return { ok: false, error: 'Invalid substation identifier.' };
      }
      if (!this.watched.has(substationId)) {
        const res = this.watchSubstation(substationId);
        if (!res.ok) return res;
      }
      targetId = substationId;
    } else if (drillType === 'voltage_sag' || drillType === 'voltage_swell') {
      const first = Array.from(this.watched.keys())[0];
      targetId = first || null;
    }

    const nowMs = Date.now();
    this.activeDrills.push({
      type: drillType as ActiveDrill['type'],
      substationId: targetId,
      startedAtMs: nowMs,
      expiresAtMs: nowMs + 24_000,
    });
    this.runTick(true);
    return { ok: true };
  }

  public searchCatalogSubstations(query: string, limit = 20) {
    const clean = String(query || '').trim();
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const rows = clean
      ? (this.db
          .prepare(
            `SELECT id, name, category, ercot_zone, county, voltage_kv, operator, lat, lon
             FROM fixed_assets
             WHERE category IN ('substation', 'dc_tie')
               AND (name LIKE ? OR operator LIKE ? OR county LIKE ? OR ercot_zone LIKE ?)
             ORDER BY COALESCE(voltage_kv, 0) DESC, name ASC
             LIMIT ?`
          )
          .all(`%${clean}%`, `%${clean}%`, `%${clean}%`, `%${clean}%`, safeLimit) as unknown as DbSubstationRow[])
      : (this.db
          .prepare(
            `SELECT id, name, category, ercot_zone, county, voltage_kv, operator, lat, lon
             FROM fixed_assets
             WHERE category IN ('substation', 'dc_tie')
             ORDER BY COALESCE(voltage_kv, 0) DESC, name ASC
             LIMIT ?`
          )
          .all(safeLimit) as unknown as DbSubstationRow[]);

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      ercotZone: r.ercot_zone,
      county: r.county,
      nominalKv: r.voltage_kv || 138,
      operator: r.operator,
      watched: this.watched.has(r.id),
    }));
  }

  public attachWebSocket(server: HttpServer): void {
    this.wss = new WebSocketServer({
      server,
      path: '/ws/substation-telemetry',
      maxPayload: MAX_WS_PAYLOAD_BYTES,
    });

    this.wss.on('connection', (ws: WebSocket) => {
      if (this.wss && this.wss.clients.size > MAX_WS_CLIENTS) {
        ws.close(1013, 'Server telemetry connection capacity reached');
        return;
      }

      // Send authoritative initial state immediately upon connection
      this.sendSafe(ws, {
        type: 'telemetry:init',
        payload: this.getSnapshot(),
      });

      ws.on('message', (raw) => {
        try {
          const text = raw.toString('utf8');
          if (text.length > MAX_WS_PAYLOAD_BYTES) return;
          const msg = JSON.parse(text) as Record<string, unknown>;
          const type = String(msg?.type || '');

          if (type === 'watch' && typeof msg.substationId === 'string') {
            this.watchSubstation(msg.substationId);
          } else if (type === 'unwatch' && typeof msg.substationId === 'string') {
            this.unwatchSubstation(msg.substationId);
          } else if (type === 'ack_alert' && typeof msg.alertId === 'string') {
            this.acknowledgeAlert(msg.alertId);
          } else if (type === 'ack_all') {
            this.acknowledgeAllAlerts();
          } else if (type === 'update_thresholds' && msg.thresholds && typeof msg.thresholds === 'object') {
            this.updateThresholds(msg.thresholds as Partial<TelemetryThresholds>);
          } else if (type === 'drill' && typeof msg.drillType === 'string') {
            this.triggerDrill(
              msg.drillType,
              typeof msg.substationId === 'string' ? msg.substationId : null
            );
          }
        } catch {
          // Ignore malformed client frames safely
        }
      });
    });

    if (!this.tickTimer) {
      this.tickTimer = setInterval(() => this.runTick(true), TICK_INTERVAL_MS);
    }
  }

  private sendSafe(ws: WebSocket, message: Record<string, unknown>): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private broadcast(message: Record<string, unknown>): void {
    if (!this.wss || this.wss.clients.size === 0) return;
    const serialized = JSON.stringify(message);
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  public stop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.wss?.close();
  }
}
