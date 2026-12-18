import React, { Component, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { TopNav, type WorkspaceTab } from './components/TopNav.tsx';
import type { LiveErcotData } from './components/OperationsAndResilience.tsx';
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

class ModuleErrorBoundary extends Component<
  { activeTab: string; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { activeTab: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Chunk or module render failure' };
  }

  override componentDidUpdate(prevProps: { activeTab: string }) {
    if (prevProps.activeTab !== this.props.activeTab && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div
          className="tx-card-glow p-8 text-center space-y-4 border border-amber-500/40"
          data-testid="module-error-boundary"
        >
          <div className="text-xs font-mono uppercase tracking-wider text-amber-400">
            Module Recovery Guard · Lazy Chunk / Render Protection
          </div>
          <h2 className="text-lg font-bold text-white">
            Failed to load or render the {this.props.activeTab} module
          </h2>
          <p className="text-xs font-mono text-zinc-400 max-w-xl mx-auto">
            {this.state.message}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              Retry Module
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-medium text-zinc-200"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const CorpusAndSchema = lazy(() =>
  import('./components/CorpusAndSchema.tsx').then((m) => ({ default: m.CorpusAndSchema }))
);
const DigitalTwinMap = lazy(() =>
  import('./components/DigitalTwinMap.tsx').then((m) => ({ default: m.DigitalTwinMap }))
);
const FacilityImageryView = lazy(() =>
  import('./components/FacilityImageryView.tsx').then((m) => ({ default: m.FacilityImageryView }))
);
const OperationsCenter = lazy(() =>
  import('./components/OperationsAndResilience.tsx').then((m) => ({ default: m.OperationsCenter }))
);
const ResilienceLab = lazy(() =>
  import('./components/OperationsAndResilience.tsx').then((m) => ({ default: m.ResilienceLab }))
);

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

  const loadAll = useCallback(async (ecoOverride?: boolean) => {
    setSyncing(true);
    try {
      const eco = ecoOverride !== undefined ? ecoOverride : !liveApisOn;
      const [snapRes, corpRes, liveRes] = await Promise.all([
        fetch('/api/snapshot').then((r) => r.json()),
        fetch('/api/corpus').then((r) => r.json()),
        fetch(`/api/live/ercot?eco=${eco ? '1' : '0'}`).then((r) => r.json()),
      ]);
      setSnapshot(snapRes);
      setCorpus(corpRes);
      setLiveData(liveRes);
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
          <ModuleErrorBoundary activeTab={activeTab}>
            <Suspense
              fallback={
                <div className="tx-card p-10 text-center text-xs text-zinc-400 font-mono">
                  Loading Texas Digital Twin module...
                </div>
              }
            >
              {activeTab === 'corpus' && (
                <CorpusAndSchema
                  snapshot={snapshot}
                  corpus={corpus}
                  onRefresh={() => loadAll()}
                />
              )}
            {activeTab === 'twin' && (
              <DigitalTwinMap
                fixedAssets={corpus.fixedAssets}
                corridors={corpus.corridors}
                derAndLoads={corpus.derAndLoads}
                constraints={corpus.infraConstraints}
                domains={corpus.domains}
                onRefresh={() => loadAll()}
              />
            )}
            {activeTab === 'imagery' && (
              <FacilityImageryView
                imageryViews={corpus.imageryViews}
                fixedAssets={corpus.fixedAssets}
                derAndLoads={corpus.derAndLoads}
                onJumpToResilienceFta={() => setActiveTab('resilience')}
              />
            )}
            {activeTab === 'operations' && (
              <OperationsCenter
                liveData={liveData}
                telemetryStreams={corpus.telemetryStreams}
                distributionZones={corpus.distributionZones}
                derAndLoads={corpus.derAndLoads}
                fixedAssets={corpus.fixedAssets}
                corridors={corpus.corridors}
                infraConstraints={corpus.infraConstraints}
              />
            )}
            {activeTab === 'resilience' && (
              <ResilienceLab
                outageEvents={corpus.outageEvents}
                fixedAssets={corpus.fixedAssets}
                corridors={corpus.corridors}
                derAndLoads={corpus.derAndLoads}
                distributionZones={corpus.distributionZones}
                infraConstraints={corpus.infraConstraints}
              />
            )}
            </Suspense>
          </ModuleErrorBoundary>
        )}
      </main>
    </div>
  );
}
