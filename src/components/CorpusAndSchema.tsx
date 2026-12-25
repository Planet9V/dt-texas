import React, { useState } from 'react';
import { IntelligenceDashboard } from './IntelligenceDashboard.tsx';
import { TexasTechExplorer } from './TexasTechExplorer.tsx';
import { TexasOrgAndOsintView } from './TexasOrgAndOsintView.tsx';
import { TexasCooperativesView } from './TexasCooperativesView.tsx';
import { SwarmCollectorView } from './SwarmCollectorView.tsx';
import { MarkdownCorpusView } from './MarkdownCorpusView.tsx';
import { CustomSwarmAiView } from './CustomSwarmAiView.tsx';
import { OpenSourceProvenanceView } from './OpenSourceProvenanceView.tsx';
import { ArchitectureAndSchemaView } from './ArchitectureAndSchemaView.tsx';
import { CorpusCompletenessAndDependenciesView } from './CorpusCompletenessAndDependenciesView.tsx';
import { DataIntegrityAuditView } from './DataIntegrityAuditView.tsx';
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
} from '../types.ts';

export type CorpusSubTab =
  | 'intelligence'
  | 'integrity'
  | 'coops'
  | 'completeness'
  | 'technology'
  | 'org-osint'
  | 'collector'
  | 'dossiers'
  | 'swarm'
  | 'provenance'
  | 'architecture';

interface CorpusAndSchemaProps {
  snapshot: DashboardSnapshot;
  corpus: {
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
  };
  onRefresh: () => Promise<void> | void;
  onOpenCoopBattlecard?: (coopId: string) => void;
}

export const CorpusAndSchema: React.FC<CorpusAndSchemaProps> = ({
  snapshot,
  corpus,
  onRefresh,
  onOpenCoopBattlecard,
}) => {
  const [subTab, setSubTab] = useState<CorpusSubTab>('intelligence');
  const [selectedDossierId, setSelectedDossierId] = useState<string | null>(null);
  const [collectorInitialWave, setCollectorInitialWave] = useState<number | 'ALL'>('ALL');

  const handleOpenDossier = (branchId: string) => {
    setSelectedDossierId(branchId);
    setSubTab('dossiers');
  };

  const handleJumpToCollectorWave = (wave: number) => {
    setCollectorInitialWave(wave);
    setSubTab('collector');
  };

  const tabs: { id: CorpusSubTab; label: string }[] = [
    { id: 'intelligence', label: 'Intelligence Dashboard' },
    { id: 'integrity', label: 'Data Integrity Audit' },
    { id: 'coops', label: 'TX Co-ops, DERMS & Law' },
    { id: 'completeness', label: 'Completeness & Dependencies' },
    { id: 'technology', label: 'Tech Stack & Matrix' },
    { id: 'org-osint', label: 'Org Chart & OSINT' },
    { id: 'collector', label: 'Swarm Collector & Plan' },
    { id: 'dossiers', label: `Markdown Corpus (${corpus.branches.length})` },
    { id: 'swarm', label: 'Defenderware GTM Agents & Repo' },
    { id: 'provenance', label: `Open-Source Provenance (${snapshot.kpis.liveWebCitations})` },
    { id: 'architecture', label: 'Architecture & Schema' },
  ];

  return (
    <div className="space-y-4">
      {/* Header + Sub-Tabs */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">
          Swarm Research Corpus, Intelligence Dashboard & Data Schema
        </h1>
        <p className="text-xs text-zinc-400 mt-0.5 font-mono">
          Live database-driven Texas Energy analytics ({snapshot.kpis.completedBranches}/{snapshot.kpis.totalBranches}{' '}
          branches · {snapshot.kpis.totalWords.toLocaleString()} words ·{' '}
          {snapshot.kpis.canonicalEntities.toLocaleString()} canonical entities · {snapshot.kpis.liveWebCitations}{' '}
          citations).
        </p>

        <div className="flex flex-wrap items-center gap-1.5 mt-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                subTab === t.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Intelligence Dashboard */}
      {subTab === 'intelligence' && (
        <IntelligenceDashboard
          snapshot={snapshot}
          branches={corpus.branches}
          provenanceSources={corpus.provenanceSources}
          canonicalRowsByTable={{
            fixed_assets: corpus.fixedAssets as unknown as Record<string, unknown>[],
            transmission_corridors: corpus.corridors as unknown as Record<string, unknown>[],
            distribution_zones: corpus.distributionZones as unknown as Record<string, unknown>[],
            der_and_loads: corpus.derAndLoads as unknown as Record<string, unknown>[],
            telemetry_streams: corpus.telemetryStreams as unknown as Record<string, unknown>[],
            infra_constraints: corpus.infraConstraints as unknown as Record<string, unknown>[],
            outage_and_stress_events: corpus.outageEvents as unknown as Record<string, unknown>[],
            org_and_osint_entities: corpus.orgEntities as unknown as Record<string, unknown>[],
            imagery_and_views: corpus.imageryViews as unknown as Record<string, unknown>[],
            provenance_sources: corpus.provenanceSources as unknown as Record<string, unknown>[],
          }}
          onJumpToTab={(t) => setSubTab(t)}
          onOpenDossier={handleOpenDossier}
        />
      )}

      {/* 1a. Live Database Integrity Audit & Provenance Scorecard */}
      {subTab === 'integrity' && <DataIntegrityAuditView />}

      {/* 1b. Texas Electric Cooperatives, DERMS, RFPs & Law */}
      {subTab === 'coops' && (
        <TexasCooperativesView
          branches={corpus.branches}
          fixedAssets={corpus.fixedAssets}
          onOpenDossier={handleOpenDossier}
          onOpenCoopBattlecard={onOpenCoopBattlecard}
        />
      )}

      {/* 1b. Completeness Audit & Cross-Sector Dependencies */}
      {subTab === 'completeness' && (
        <CorpusCompletenessAndDependenciesView
          snapshot={snapshot}
          domains={corpus.domains}
          branches={corpus.branches}
          infraConstraints={corpus.infraConstraints}
          onOpenDossier={handleOpenDossier}
          onJumpToCollectorWave={handleJumpToCollectorWave}
        />
      )}

      {/* 2. Tech Stack & Matrix */}
      {subTab === 'technology' && (
        <TexasTechExplorer
          snapshot={snapshot}
          branches={corpus.branches}
          provenanceSources={corpus.provenanceSources}
          onOpenDossier={handleOpenDossier}
        />
      )}

      {/* 3. Org Chart & OSINT */}
      {subTab === 'org-osint' && (
        <TexasOrgAndOsintView
          orgEntities={corpus.orgEntities}
          branches={corpus.branches}
          fixedAssets={corpus.fixedAssets}
          corridors={corpus.corridors}
          onOpenDossier={handleOpenDossier}
          onOpenCoopBattlecard={onOpenCoopBattlecard}
        />
      )}

      {/* 4. Swarm Collector & Plan */}
      {subTab === 'collector' && (
        <SwarmCollectorView
          snapshot={snapshot}
          domains={corpus.domains}
          branches={corpus.branches}
          initialWave={collectorInitialWave}
          onRefresh={onRefresh}
          onOpenDossier={handleOpenDossier}
          onJumpToSwarmAi={() => setSubTab('swarm')}
        />
      )}

      {/* 5. Markdown Corpus */}
      {subTab === 'dossiers' && (
        <MarkdownCorpusView
          snapshot={snapshot}
          domains={corpus.domains}
          branches={corpus.branches}
          initialBranchId={selectedDossierId}
          onInspectInCollector={() => setSubTab('collector')}
        />
      )}

      {/* 6. Custom Swarm AI */}
      {subTab === 'swarm' && (
        <CustomSwarmAiView
          domains={corpus.domains}
          branches={corpus.branches}
          onRefresh={onRefresh}
          onOpenDossier={handleOpenDossier}
        />
      )}

      {/* 7. Open-Source Provenance */}
      {subTab === 'provenance' && (
        <OpenSourceProvenanceView
          snapshot={snapshot}
          domains={corpus.domains}
          telemetryStreams={corpus.telemetryStreams}
          provenanceSources={corpus.provenanceSources}
        />
      )}

      {/* 8. Architecture & Schema */}
      {subTab === 'architecture' && (
        <ArchitectureAndSchemaView snapshot={snapshot} branches={corpus.branches} />
      )}
    </div>
  );
};
