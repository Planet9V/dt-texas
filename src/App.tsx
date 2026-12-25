import React, { useCallback, useEffect, useState } from 'react';
import { TopNav, type WorkspaceTab } from './components/TopNav.tsx';
import { CorpusAndSchema } from './components/CorpusAndSchema.tsx';
import { DefenderwareGtmWorkspace } from './components/DefenderwareGtmWorkspace.tsx';
import { DigitalTwinMap } from './components/DigitalTwinMap.tsx';
import { FacilityImageryView } from './components/FacilityImageryView.tsx';
import {
  OperationsCenter,
  ResilienceLab,
  type CrossSectorTelemetryData,
  type LiveErcotData,
} from './components/OperationsAndResilience.tsx';
import type {
  DashboardSnapshot,
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  ImageryView,
  InfraConstraint,
  OrgOsintEntity,
  OutageStressEvent,
  ProvenanceSource,
  ResearchBranch,
  ResearchDomain,
  TelemetryStream,
  TransmissionCorridor,
} from './types.ts';

interface CorpusPayload {
  domains: ResearchDomain[];
  branches: ResearchBranch[];
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  distributionZones: DistributionZone[];
  derAndLoads: DerAndLoad[];
  telemetryStreams: TelemetryStream[];
  infraConstraints: InfraConstraint[];
  outageEvents: OutageStressEvent[];
  orgEntities: OrgOsintEntity[];
  imageryViews: ImageryView[];
  provenanceSources: ProvenanceSource[];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('corpus');
  const [liveApisOn, setLiveApisOn] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState('--:--:--');
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [corpus, setCorpus] = useState<CorpusPayload | null>(null);
  const [liveData, setLiveData] = useState<LiveErcotData | null>(null);
  const [crossSectorLive, setCrossSectorLive] = useState<CrossSectorTelemetryData | null>(null);
  const [monitorSubstationId, setMonitorSubstationId] = useState<string | null>(null);
  const [battlecardCoopId, setBattlecardCoopId] = useState<string | null>(null);

  const openCoopBattlecard = useCallback((coopId: string) => {
    setBattlecardCoopId(coopId);
    setActiveTab('agents');
  }, []);

  const loadAll = useCallback(async (ecoOverride?: boolean) => {
    setSyncing(true);
    try {
      const eco = ecoOverride !== undefined ? ecoOverride : !liveApisOn;
      const [snapRes, corpRes, liveRes, crossRes] = await Promise.all([
        fetch('/api/snapshot').then((r) => r.json()),
        fetch('/api/corpus').then((r) => r.json()),
        fetch(`/api/live/ercot?eco=${eco ? '1' : '0'}`).then((r) => r.json()),
        fetch(`/api/live/cross-sector?eco=${eco ? '1' : '0'}`).then((r) => r.json()),
      ]);
      setSnapshot(snapRes);
      setCorpus(corpRes);
      setLiveData(liveRes);
      setCrossSectorLive(crossRes);
      setLastSyncLabel(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Failed to sync dt-texas API:', err);
    } finally {
      setSyncing(false);
    }
  }, [liveApisOn]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        snapshot={snapshot}
        liveApisOn={liveApisOn}
        onToggleLiveApis={() => {
          const next = !liveApisOn;
          setLiveApisOn(next);
          loadAll(!next);
        }}
        onSyncNow={() => loadAll()}
        syncing={syncing}
        lastSyncLabel={lastSyncLabel}
      />

      <main className="max-w-[1460px] mx-auto px-4 lg:px-6 py-5">
        {!snapshot || !corpus ? (
          <div className="tx-card p-12 text-center text-sm text-zinc-400 font-mono">
            Loading Texas Energy Digital Twin SQLite corpus...
          </div>
        ) : (
          <>
            {activeTab === 'corpus' && (
              <CorpusAndSchema
                snapshot={snapshot}
                corpus={corpus}
                onRefresh={() => loadAll()}
                onOpenCoopBattlecard={openCoopBattlecard}
              />
            )}
            {activeTab === 'twin' && (
              <DigitalTwinMap
                fixedAssets={corpus.fixedAssets}
                corridors={corpus.corridors}
                distributionZones={corpus.distributionZones}
                orgEntities={corpus.orgEntities}
                derAndLoads={corpus.derAndLoads}
                constraints={corpus.infraConstraints}
                onMonitorSubstation={(substationId) => {
                  setMonitorSubstationId(substationId);
                  setActiveTab('operations');
                }}
                onOpenCoopBattlecard={openCoopBattlecard}
              />
            )}
            {activeTab === 'imagery' && (
              <FacilityImageryView imageryViews={corpus.imageryViews} />
            )}
            {activeTab === 'operations' && (
              <OperationsCenter
                liveData={liveData}
                crossSectorLive={crossSectorLive}
                telemetryStreams={corpus.telemetryStreams}
                distributionZones={corpus.distributionZones}
                ecoMode={!liveApisOn}
                initialSubstationId={monitorSubstationId}
                onConsumeInitialSubstation={() => setMonitorSubstationId(null)}
                onRefreshTelemetry={() => loadAll()}
                syncing={syncing}
              />
            )}
            {activeTab === 'resilience' && (
              <ResilienceLab
                outageEvents={corpus.outageEvents}
                infraConstraints={corpus.infraConstraints}
                fixedAssets={corpus.fixedAssets}
              />
            )}
            {activeTab === 'agents' && (
              <DefenderwareGtmWorkspace
                domains={corpus.domains}
                branches={corpus.branches}
                onRefresh={() => loadAll()}
                onOpenDossier={() => setActiveTab('corpus')}
                initialCoopId={battlecardCoopId}
                onConsumeInitialCoop={() => setBattlecardCoopId(null)}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
