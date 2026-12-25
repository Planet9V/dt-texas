import type { DatabaseSync } from 'node:sqlite';
import { GoogleGenAI } from '@google/genai';
import {
  TEXAS_COOP_DIRECTORY,
  TEXAS_COOP_MEETINGS_AND_ADVISORIES,
  TEXAS_COOP_RFPS_AND_PPAS,
  TEXAS_COOP_STATUTES,
  TEXAS_COOP_SUMMARY,
} from '../src/data/texasCoopDirectory.ts';
import {
  buildCoopIssuesAndChallenges,
  getGtFamilyMeta,
  resolveCoopGtFamilyId,
} from '../src/data/texasCoopHierarchy.ts';
import {
  TEXAS_LICENSED_CUTSETS,
  TEXAS_ORG_TREE,
  TEXAS_OSINT_SIGNALS,
} from '../src/data/texasOrgOsintCatalog.ts';
import { TEXAS_CONTROL_CENTERS } from '../src/data/texasControlCentersCatalog.ts';
import {
  getGithubRepoFile,
  getGithubSyncStatus,
  searchGithubCorpus,
  TARGET_GITHUB_FULL_NAME,
} from './github-sync.ts';
import {
  fetchLiveErcotSuite,
  fetchLiveOutagesAndRadar,
  fetchLiveTexasGridNews,
} from './live-feeds.ts';
import {
  ALL_COOP_GTM_INTEL,
  COOP_GTM_INTEL_BY_ID,
  DEFENDERWARE_PILLARS,
  GT_MULTIPLIER_ROLLUPS,
  TEXAS_COOP_CHANNEL_PARTNERS,
  TEXAS_COOP_EVENTS_CALENDAR,
  TEXAS_COOP_FUNDING_AND_TRIGGERS,
} from '../src/data/texasCoopGtmIntelligence.ts';
import { searchDefenderwarePlaybooksAndCrm } from './gtm-store.ts';

export type DefenderwareAgentId =
  | 'gtm-account-dossier'
  | 'ot-tech-cyber-audit'
  | 'people-org-mapper'
  | 'texas-ecosystem-analyst'
  | 'executive-outreach';

export interface AgentToolTraceEntry {
  tool: string;
  args: Record<string, unknown>;
  hitCount: number;
  summary: string;
  durationMs: number;
}

export interface CitedRepoFile {
  path: string;
  title: string;
  htmlUrl: string;
}

export interface DefenderwareAgentResult {
  agentId: DefenderwareAgentId;
  agentLabel: string;
  model: string;
  answer: string;
  toolTrace: AgentToolTraceEntry[];
  citedRepoFiles: CitedRepoFile[];
  repoCommitSha: string;
  totalIndexedRepoFiles: number;
}

export const DEFENDERWARE_AGENTS: Record<
  DefenderwareAgentId,
  { label: string; focus: string; systemAddendum: string }
> = {
  'gtm-account-dossier': {
    label: 'Defenderware Account GTM Strategist',
    focus: 'Target account battlecards, buying triggers, RFP timing, competitive wedges, and executive value propositions for Defenderware across Texas utilities, G&Ts, co-ops, TDSPs, and industrial mega-loads.',
    systemAddendum: `You are Defenderware's Principal Texas Energy Go-To-Market (GTM) Strategist.
Deliver an actionable, evidence-backed Defenderware GTM Account Battlecard or Market Strategy using real data from Planet9V/dt-texas and SQLite:
1. Executive Target Summary & Commercial Fit (scale, meters/households, peak MW, substations, territory growth).
2. Key Decision-Makers, Org Structure & Governance (exact CEOs/GMs, boards, upstream G&T/QSE links, websites, meeting calendars).
3. OT/IT Technology Stack & Cyber/Resilience Pain Points (EMS, ADMS, SCADA, AMI vendor, DERMS status, NERC CIP / SB 6 / RRC §3.65 compliance triggers).
4. Active Procurement & Live Operational Hooks (active RFPs/PPAs, USDA New ERA/RUS funding, live outages/grid news).
5. Defenderware GTM Entry Wedge, Pitch Angles & 30/60/90-Day Pursuit Plan (concrete next actions, stakeholders to approach, and proof points).`,
  },
  'ot-tech-cyber-audit': {
    label: 'OT / SCADA / Control Room Tech-Gap Analyst',
    focus: 'Deep technical mapping of EMS, ADMS, SCADA, AMI, DERMS, telemetry protocols, NERC CIP tiers, and single-point licensed cut-sets across Texas utilities.',
    systemAddendum: `You are Defenderware's Principal OT/ICS & Control Room Architecture Analyst for the Texas electric grid.
Map real control center stacks (Siemens Spectrum Power, GE/Alstom, Schneider EcoStruxure ADMS, Landis+Gyr/Itron/Sensus/Tantalus AMI, DERMS), telemetry protocols (ICCP/TASE.2, DNP3, IEC 61850, IEEE C37.118 PMU), NERC CIP impact tiers, and single-point licensed cut-sets. Identify concrete architectural gaps and Defenderware deployment wedges.`,
  },
  'people-org-mapper': {
    label: 'Decision-Maker & Cooperative Org Mapper',
    focus: 'Maps CEOs/GMs, boards, G&T wholesale hierarchies, PUCT/ERCOT/RRC reporting chains, member cooperative networks, websites, and meeting calendars.',
    systemAddendum: `You are Defenderware's Texas Energy Executive & Organizational Intelligence Analyst.
Produce structured Markdown tables of real Texas energy organizations, G&T-to-member hierarchies, CEOs/GMs, board structures, HQ cities, official websites, active RFPs, and board meeting cycles sourced directly from tool calls. Never fabricate executive names; explicitly label [NON-PUBLIC BOUNDARY] if a lower-tier internal director is not in public records.`,
  },
  'texas-ecosystem-analyst': {
    label: 'Deep Texas Grid & Cross-Sector Research Analyst',
    focus: 'Publication-grade technical and regulatory synthesis across all 95 Planet9V/dt-texas research dossiers, 4,137 fixed assets, 3,441 transmission lines, and cross-sector LNG/water/CHIPS/fiber dependencies.',
    systemAddendum: `You are a Principal Texas Power Systems & ERCOT Ecosystem Research Architect synthesizing the Planet9V/dt-texas intelligence corpus.
Ground every engineering, regulatory, and geospatial claim in tool outputs from the synced GitHub dossiers and SQLite database. Include crisp Markdown tables of parameters, assets, or constraints, and cite exact Planet9V/dt-texas file paths.`,
  },
  'executive-outreach': {
    label: 'Defenderware Executive Outreach & Campaign Architect',
    focus: 'Tailored executive outreach emails, discovery call briefs, board-ready talking points, and event/RFP campaign sequences anchored in real Texas utility pain points and live grid triggers.',
    systemAddendum: `You are Defenderware's Enterprise Energy GTM Outreach Architect.
Using real facts from Planet9V/dt-texas (exact utility name, CEO/GM, AMI/DERMS/EMS stack, substations/line miles, counties served, RFPs, and live ERCOT/news triggers), craft hyper-specific executive outreach:
- Account Context & Why-Now Trigger
- Personalized Executive Email (concise, high-signal, zero generic fluff)
- LinkedIn / Call Opener & 5 Sharp Discovery Questions tailored to their exact OT/DERMS/regulatory reality
- Anticipated Objections & Evidence-Backed Counters.`,
  },
};

const AGENT_TOOLS = [
  {
    type: 'function' as const,
    name: 'search_github_repo',
    description:
      'Full-text FTS5 search across the synced Planet9V/dt-texas GitHub repository (95+ Texas electricity research dossiers, data catalogs, architecture docs, and plans). Always call this to ground analysis in the repo corpus.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords, e.g., "DERMS 4CP cooperative", "NERC CIP EMS SCADA", "Permian 765 kV STEP", "Brazos Chapter 11", "SB 6 data center".',
        },
        category: {
          type: 'string',
          description: 'Optional filter: "ALL", "dossier", "catalog", "architecture", or "plan_data".',
        },
        limit: {
          type: 'integer',
          description: 'Max number of matching chunks to return (1-12). Default 8.',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'read_github_file',
    description:
      'Read the full text of a specific file from the synced Planet9V/dt-texas GitHub repository (e.g., "corpus/waves/wave-24/b24_2-coop-derms-4cp.md" or "README.md").',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Exact repository file path returned by search_github_repo.',
        },
      },
      required: ['path'],
    },
  },
  {
    type: 'function' as const,
    name: 'search_texas_coops_and_people',
    description:
      'Search all 102 Texas Electric Cooperatives & G&Ts, 123+ Texas Energy Org Tree units (PUCT, ERCOT, TDSPs, Munis, Gencos, OEMs), CEO/GM leadership, boards, websites, AMI/DERMS/ADMS stacks, issues, RFPs/PPAs, board meetings, and Texas co-op statutes.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Name, city, county, G&T name, CEO/GM, AMI/DERMS vendor, or keyword (leave empty or use "all" to return top utilities by scale).',
        },
        gtFamily: {
          type: 'string',
          description: 'Optional G&T filter keyword (e.g., "Brazos", "LCRA", "STEC", "Golden Spread", "Rayburn", "ETEC").',
        },
        dermsFilter: {
          type: 'string',
          description: 'Optional DERMS status filter: "Production", "Pilot", "RFP / Procurement", or "Planned".',
        },
        includeRfpsAndMeetings: {
          type: 'boolean',
          description: 'Set true to also return matching active RFPs/PPAs, board meetings, and statutes.',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'query_grid_assets_and_corridors',
    description:
      'Query the live SQLite Texas grid database (4,137 fixed assets: substations, plants, LNG, fabs, water, gas hubs; 3,441 transmission corridors; active GTC constraints; and canonical org_and_osint_entities).',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Operator, utility, substation, plant, county, or zone keyword (e.g., "Oncor", "Pedernales", "Comanche Peak", "Travis", "Permian").',
        },
        category: {
          type: 'string',
          description: 'Optional fixed_assets category filter (e.g., "substation", "natural_gas", "bess", "nuclear", "lng_terminal", "semiconductor_fab", "dc_tie").',
        },
        minVoltageKv: {
          type: 'number',
          description: 'Optional minimum voltage in kV (e.g., 345 or 138).',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'query_control_centers_and_osint',
    description:
      'Query all 18 Texas Control Centers (ERCOT, Oncor, CenterPoint, AEP TX, TNMP, CPS, Austin Energy, LCRA, Brazos, STEC, GSEC, Entergy, Xcel, etc.) with EMS/ADMS/SCADA vendors, NERC CIP tiers, QSE ops, OSINT technology signals, and licensed single-point cut-sets.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Organization, vendor, protocol, or keyword (e.g., "Siemens", "Schneider", "ERCOT", "NERC CIP", "SCADA", "Brazos", "all").',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_live_texas_triggers',
    description:
      'Fetch live real-time Texas grid triggers for timely Defenderware GTM outreach: live ERCOT demand/reserves/EEA status, live DOE county utility outages, active NWS weather alerts, and latest Texas energy news headlines.',
    parameters: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'Optional keyword to filter relevant news/outages (e.g., "co-op", "ERCOT", "BESS", "outage").',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'query_defenderware_playbook_and_gtm',
    description:
      'Retrieve Defenderware’s live editable 5-pillar positioning playbooks (OT/SCADA/Substation, 24/7 Managed SOC/MDR, DERMS/AMI/Grid-Edge, NERC CIP/RC3 Suite, OT Advisory/G&T Shared-Service), objection handlers, board ROI templates, and any saved SQLite CRM deal stages, field notes, or buying-committee contacts.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Topic, objection, pillar, or cooperative name (e.g., "NISC objection", "4CP ROI", "Managed SOC", "Pedernales", "Brazos").',
        },
        coopId: {
          type: 'string',
          description: 'Optional cooperative ID (e.g., "coop-pec", "coop-coserv", "coop-gt-stec") to fetch saved CRM notes and verified contacts for that specific account.',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'query_coop_icp_funding_and_channels',
    description:
      'Query deterministic 0–100 Defenderware ICP scores across all 102 Texas electric cooperatives & G&Ts, G&T force-multiplier rollups (STEC, Rayburn, GSEC, ETEC, LCRA, post-Brazos), federal/state funding triggers (DOE RMUC, NRECA RC3, USDA New ERA, Texas Energy Fund), engineering consultants (GDS, Schneider Engineering, C.H. Guernsey, PSE), CIS/SCADA channel partners (NISC, Survalent, Milsoft), and TEC/NRECA events.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Keyword such as cooperative name, G&T family, tier ("Tier 1"), grant ("RMUC", "New ERA", "TxEF"), consultant ("GDS", "Schneider"), or "top" for highest-scored accounts.',
        },
        icpTier: {
          type: 'string',
          description: 'Optional filter: "Tier 1 Direct", "Tier 2 G&T / Channel", "Tier 3 Nurture", or "ALL".',
        },
      },
      required: ['query'],
    },
  },
];

async function executeAgentTool(
  db: DatabaseSync,
  name: string,
  rawArgs: Record<string, unknown>,
  citedMap: Map<string, CitedRepoFile>
): Promise<{ output: unknown; hitCount: number; summary: string }> {
  if (name === 'search_github_repo') {
    const query = String(rawArgs.query || '').trim();
    const category = typeof rawArgs.category === 'string' ? rawArgs.category : 'ALL';
    const limit = Math.min(12, Math.max(1, Number(rawArgs.limit || 8)));
    const hits = searchGithubCorpus(db, query, { category, limit });
    for (const h of hits) {
      citedMap.set(h.filePath, { path: h.filePath, title: h.title, htmlUrl: h.htmlUrl });
    }
    return {
      output: {
        repo: TARGET_GITHUB_FULL_NAME,
        query,
        hitCount: hits.length,
        hits: hits.map((h) => ({
          path: h.filePath,
          title: h.title,
          heading: h.heading,
          category: h.category,
          htmlUrl: h.htmlUrl,
          excerpt: h.snippet,
        })),
      },
      hitCount: hits.length,
      summary: `FTS5 search "${query}" matched ${hits.length} chunks across ${TARGET_GITHUB_FULL_NAME}`,
    };
  }

  if (name === 'read_github_file') {
    const filePath = String(rawArgs.path || '').trim();
    const file = getGithubRepoFile(db, filePath);
    if (!file) {
      return {
        output: { error: `File not found in synced ${TARGET_GITHUB_FULL_NAME}: ${filePath}` },
        hitCount: 0,
        summary: `File not found: ${filePath}`,
      };
    }
    citedMap.set(file.path, { path: file.path, title: file.title, htmlUrl: file.htmlUrl });
    const truncated = file.content.length > 10_000;
    return {
      output: {
        path: file.path,
        title: file.title,
        category: file.category,
        wordCount: file.wordCount,
        htmlUrl: file.htmlUrl,
        truncated,
        content: file.content.slice(0, 10_000),
      },
      hitCount: 1,
      summary: `Read ${file.path} (${file.wordCount.toLocaleString()} words)`,
    };
  }

  if (name === 'search_texas_coops_and_people') {
    const q = String(rawArgs.query || '').trim().toLowerCase();
    const gtFilter = String(rawArgs.gtFamily || '').trim().toLowerCase();
    const dermsFilter = String(rawArgs.dermsFilter || '').trim().toLowerCase();
    const includeRfps = Boolean(rawArgs.includeRfpsAndMeetings);
    const broad = !q || q === 'all' || q === 'top';

    const matchedCoops = TEXAS_COOP_DIRECTORY.filter((c) => {
      if (gtFilter) {
        const famLabel = getGtFamilyMeta(resolveCoopGtFamilyId(c)).label.toLowerCase();
        if (
          !c.upstreamGt.toLowerCase().includes(gtFilter) &&
          !famLabel.includes(gtFilter) &&
          !c.name.toLowerCase().includes(gtFilter)
        ) {
          return false;
        }
      }
      if (dermsFilter && !c.dermsStatus.toLowerCase().includes(dermsFilter)) {
        return false;
      }
      if (broad) return true;
      const hay = [
        c.name,
        c.shortName,
        c.ceoGm,
        c.hqCity,
        c.hqCounty,
        c.upstreamGt,
        c.region,
        c.ercotZone,
        c.amiVendor,
        c.dermsStatus,
        c.dermsPlatform,
        c.admsScadaPlatform,
        c.broadbandFiberPartner,
        c.territoryProfile,
        ...c.countiesServed,
        ...c.wholesaleSuppliers,
        ...c.recentInitiatives,
      ]
        .join(' ')
        .toLowerCase();
      return q
        .split(/\s+/)
        .filter((w) => w.length >= 2)
        .some((tok) => hay.includes(tok));
    })
      .sort((a, b) => b.metersTotal - a.metersTotal || b.peakLoadMw - a.peakLoadMw)
      .slice(0, 14)
      .map((c) => ({
        id: c.id,
        name: c.name,
        coopType: c.coopType,
        region: c.region,
        ercotZone: c.ercotZone,
        hqCity: c.hqCity,
        hqAddress: c.hqAddress,
        website: c.website,
        ceoGm: c.ceoGm,
        boardSeats: c.boardSeats,
        boardDistrictStructure: c.boardDistrictStructure,
        boardMeetingCadence: c.boardMeetingCadence,
        annualMeetingMonth: c.annualMeetingMonth,
        householdsServed: c.householdsServed,
        metersTotal: c.metersTotal,
        commercialIndustrialMeters: c.commercialIndustrialMeters,
        peakLoadMw: c.peakLoadMw,
        distributionLineMiles: c.distributionLineMiles,
        substationsOwned: c.substationsOwned,
        employeesFte: c.employeesFte,
        annualRevenueUsdM: c.annualRevenueUsdM,
        upstreamGt: c.upstreamGt,
        wholesaleSuppliers: c.wholesaleSuppliers,
        wholesaleContractType: c.wholesaleContractType,
        amiVendor: c.amiVendor,
        amiPenetrationPct: c.amiPenetrationPct,
        dermsStatus: c.dermsStatus,
        dermsPlatform: c.dermsPlatform,
        admsScadaPlatform: c.admsScadaPlatform,
        broadbandFiberPartner: c.broadbandFiberPartner,
        bessMicrogridMw: c.bessMicrogridMw,
        countiesServed: c.countiesServed.slice(0, 10),
        issuesAndChallenges: buildCoopIssuesAndChallenges(c).slice(0, 4),
        recentInitiatives: c.recentInitiatives.slice(0, 3),
      }));

    const matchedOrgNodes = TEXAS_ORG_TREE.filter((n) => !n.coopProfile)
      .filter((n) => {
        if (broad) return true;
        const hay = `${n.name} ${n.leadership} ${n.location} ${n.roleBadge} ${n.mandate} ${n.techStack.join(' ')}`.toLowerCase();
        return q
          .split(/\s+/)
          .filter((w) => w.length >= 2)
          .some((tok) => hay.includes(tok));
      })
      .slice(0, 8)
      .map((n) => ({
        id: n.id,
        name: n.name,
        roleBadge: n.roleBadge,
        leadership: n.leadership,
        location: n.location,
        scaleNote: n.scaleNote,
        techStack: n.techStack,
        licensesStandards: n.licensesStandards,
      }));

    const rfps = includeRfps
      ? TEXAS_COOP_RFPS_AND_PPAS.filter((r) => {
          if (broad) return true;
          const hay = `${r.coopName} ${r.title} ${r.category} ${r.counterparty} ${r.summary}`.toLowerCase();
          return q
            .split(/\s+/)
            .filter((w) => w.length >= 2)
            .some((tok) => hay.includes(tok));
        }).slice(0, 10)
      : [];

    const meetings = includeRfps
      ? TEXAS_COOP_MEETINGS_AND_ADVISORIES.filter((m) => {
          if (broad) return true;
          const hay = `${m.coopName} ${m.title} ${m.kind} ${m.keyAgendaItems.join(' ')}`.toLowerCase();
          return q
            .split(/\s+/)
            .filter((w) => w.length >= 2)
            .some((tok) => hay.includes(tok));
        }).slice(0, 8)
      : [];

    const statutes = includeRfps ? TEXAS_COOP_STATUTES.slice(0, 6) : [];

    citedMap.set('src/data/texasCoopDirectory.ts', {
      path: 'src/data/texasCoopDirectory.ts',
      title: 'Texas Electric Cooperatives & G&Ts Directory (102 Orgs)',
      htmlUrl: `https://github.com/${TARGET_GITHUB_FULL_NAME}/blob/main/src/data/texasCoopDirectory.ts`,
    });

    const totalHits = matchedCoops.length + matchedOrgNodes.length + rfps.length;
    return {
      output: {
        summaryTotals: TEXAS_COOP_SUMMARY,
        coops: matchedCoops,
        nonCoopOrgUnits: matchedOrgNodes,
        rfpsAndPpas: rfps,
        meetingsAndAdvisories: meetings,
        statutes,
      },
      hitCount: totalHits,
      summary: `Matched ${matchedCoops.length} co-ops/G&Ts, ${matchedOrgNodes.length} TX org units${includeRfps ? `, ${rfps.length} RFPs` : ''}`,
    };
  }

  if (name === 'query_grid_assets_and_corridors') {
    const q = String(rawArgs.query || '').trim().toLowerCase();
    const category = typeof rawArgs.category === 'string' && rawArgs.category !== 'ALL' ? rawArgs.category : null;
    const minKv = Number(rawArgs.minVoltageKv || 0);
    const like = `%${q}%`;

    const assetConditions: string[] = [];
    const assetParams: (string | number)[] = [];
    if (q && q !== 'all') {
      assetConditions.push('(lower(name) LIKE ? OR lower(operator) LIKE ? OR lower(county) LIKE ? OR lower(ercot_zone) LIKE ? OR lower(notes) LIKE ?)');
      assetParams.push(like, like, like, like, like);
    }
    if (category) {
      assetConditions.push('category = ?');
      assetParams.push(category);
    }
    if (minKv > 0) {
      assetConditions.push('COALESCE(voltage_kv, 0) >= ?');
      assetParams.push(minKv);
    }
    const assetWhere = assetConditions.length > 0 ? `WHERE ${assetConditions.join(' AND ')}` : '';
    const assets = db
      .prepare(
        `SELECT id, name, category, operator, county, ercot_zone, voltage_kv, capacity_mw, fuel_or_subtype, status, notes
         FROM fixed_assets ${assetWhere}
         ORDER BY COALESCE(capacity_mw, 0) DESC, COALESCE(voltage_kv, 0) DESC
         LIMIT 15`
      )
      .all(...assetParams) as unknown as Record<string, unknown>[];

    const lineConditions: string[] = [];
    const lineParams: (string | number)[] = [];
    if (q && q !== 'all') {
      lineConditions.push('(lower(name) LIKE ? OR lower(owner) LIKE ? OR lower(ercot_zone) LIKE ?)');
      lineParams.push(like, like, like);
    }
    if (minKv > 0) {
      lineConditions.push('COALESCE(voltage_kv, 0) >= ?');
      lineParams.push(minKv);
    }
    const lineWhere = lineConditions.length > 0 ? `WHERE ${lineConditions.join(' AND ')}` : '';
    const corridors = db
      .prepare(
        `SELECT id, name, corridor_type, voltage_kv, rating_mva, length_km, owner, ercot_zone
         FROM transmission_corridors ${lineWhere}
         ORDER BY COALESCE(voltage_kv, 0) DESC, COALESCE(length_km, 0) DESC
         LIMIT 12`
      )
      .all(...lineParams) as unknown as Record<string, unknown>[];

    const constraints = (
      q && q !== 'all'
        ? db
            .prepare(
              `SELECT id, name, severity, limit_mw, cascade_risk
               FROM infra_constraints
               WHERE lower(name) LIKE ? OR lower(cascade_risk) LIKE ?
               LIMIT 6`
            )
            .all(like, like)
        : db.prepare('SELECT id, name, severity, limit_mw, cascade_risk FROM infra_constraints LIMIT 6').all()
    ) as unknown as Record<string, unknown>[];

    const dbTotals = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM fixed_assets) AS fixedAssets,
           (SELECT COUNT(*) FROM transmission_corridors) AS corridors,
           (SELECT COUNT(*) FROM distribution_zones) AS distZones,
           (SELECT COUNT(*) FROM org_and_osint_entities) AS orgEntities`
      )
      .get() as unknown as Record<string, unknown>;

    const totalHits = assets.length + corridors.length + constraints.length;
    return {
      output: { dbTotals, assets, corridors, constraints },
      hitCount: totalHits,
      summary: `Queried SQLite: ${assets.length} fixed assets, ${corridors.length} corridors, ${constraints.length} constraints`,
    };
  }

  if (name === 'query_control_centers_and_osint') {
    const q = String(rawArgs.query || '').trim().toLowerCase();
    const broad = !q || q === 'all';
    const tokens = q.split(/\s+/).filter((w) => w.length >= 2);

    const centers = TEXAS_CONTROL_CENTERS.filter((c) => {
      if (broad) return true;
      const hay = `${c.organization} ${c.shortName} ${c.emsVendor} ${c.admsOmsVendor} ${c.dermsAmiStack} ${c.telemetryProtocols.join(' ')} ${c.cipImpactTier} ${c.operationalNotes}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    }).slice(0, 12);

    const signals = TEXAS_OSINT_SIGNALS.filter((s) => {
      if (broad) return true;
      const hay = `${s.title} ${s.subsystem} ${s.evidenceSource} ${s.summary}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    }).slice(0, 10);

    const cutsets = TEXAS_LICENSED_CUTSETS.filter((c) => {
      if (broad) return true;
      const hay = `${c.title} ${c.authority} ${c.affectedScope} ${c.singlePointRisk} ${c.mitigationAndBoundary}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    }).slice(0, 8);

    citedMap.set('src/data/texasControlCentersCatalog.ts', {
      path: 'src/data/texasControlCentersCatalog.ts',
      title: 'Texas Control Centers, EMS/ADMS & QSE Catalog (18 Centers)',
      htmlUrl: `https://github.com/${TARGET_GITHUB_FULL_NAME}/blob/main/src/data/texasControlCentersCatalog.ts`,
    });

    const totalHits = centers.length + signals.length + cutsets.length;
    return {
      output: { controlCenters: centers, osintSignals: signals, licensedCutsets: cutsets },
      hitCount: totalHits,
      summary: `Matched ${centers.length} control centers, ${signals.length} OSINT tech signals, ${cutsets.length} cut-sets`,
    };
  }

  if (name === 'get_live_texas_triggers') {
    const topic = String(rawArgs.topic || '').trim().toLowerCase();
    const [ercot, outages, news] = await Promise.all([
      fetchLiveErcotSuite(false),
      fetchLiveOutagesAndRadar(false),
      fetchLiveTexasGridNews(false),
    ]);

    const filteredStories = news.items
      .filter((item) => {
        if (!topic) return true;
        const hay = `${item.title} ${item.summary || ''} ${item.source}`.toLowerCase();
        return topic.split(/\s+/).some((w) => w.length >= 2 && hay.includes(w));
      })
      .slice(0, 8)
      .map((s) => ({ title: s.title, source: s.source, publishedAt: s.publishedAt, url: s.url }));

    const newsOut =
      filteredStories.length > 0
        ? filteredStories
        : news.items.slice(0, 6).map((s) => ({
            title: s.title,
            source: s.source,
            publishedAt: s.publishedAt,
            url: s.url,
          }));

    return {
      output: {
        ercot: {
          source: ercot.source,
          systemDemandMw: ercot.systemDemandMw,
          operatingReservesMw: ercot.operatingReservesMw,
          eeaLevel: ercot.eeaLevel,
          gridConditionState: ercot.gridConditionState,
          fuelMix: ercot.fuelMix,
        },
        outages: {
          source: outages.outageSource,
          totalMetersAffected: outages.totalMetersAffected,
          affectedCounties: outages.affectedCountyCount,
          topOutages: outages.outages.slice(0, 6),
          activeWeatherAlerts: outages.weatherAlerts.slice(0, 5),
        },
        liveNews: newsOut,
      },
      hitCount: newsOut.length + outages.weatherAlerts.length + 1,
      summary: `Pulled live ERCOT (${ercot.systemDemandMw} MW, ${ercot.gridConditionState}), ${outages.totalMetersAffected} TX meters out & ${newsOut.length} news stories`,
    };
  }

  if (name === 'query_defenderware_playbook_and_gtm') {
    const query = String(rawArgs.query || '').trim();
    const coopId = typeof rawArgs.coopId === 'string' ? rawArgs.coopId.trim() : undefined;
    const res = searchDefenderwarePlaybooksAndCrm(db, query, coopId);
    return {
      output: {
        pillars: DEFENDERWARE_PILLARS,
        ...res,
      },
      hitCount: res.playbooks.length + res.crmAccounts.length + res.crmContacts.length + res.crmActivities.length,
      summary: `Loaded ${res.playbooks.length} Defenderware playbooks, ${res.crmAccounts.length} CRM accounts, ${res.crmContacts.length} contacts & ${res.crmActivities.length} activities`,
    };
  }

  if (name === 'query_coop_icp_funding_and_channels') {
    const q = String(rawArgs.query || '').trim().toLowerCase();
    const tierFilter = typeof rawArgs.icpTier === 'string' && rawArgs.icpTier !== 'ALL' ? rawArgs.icpTier : null;
    const tokens = q.split(/\s+/).filter((w) => w.length >= 2);
    const isTop = !q || q === 'top' || q === 'all' || q.includes('tier 1');

    const scoredCoops = ALL_COOP_GTM_INTEL.filter((item) => {
      if (tierFilter && item.icpTier !== tierFilter) return false;
      if (isTop) return true;
      const hay = `${item.coop.id} ${item.coop.name} ${item.coop.shortName} ${item.gtFamilyLabel} ${item.icpTier} ${item.primaryPillar.title} ${item.likelyCisStack} ${item.likelyConsultantTies.join(' ')} ${item.whyNowTriggers.join(' ')}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    })
      .slice(0, 12)
      .map((i) => ({
        coopId: i.coop.id,
        name: i.coop.name,
        coopType: i.coop.coopType,
        gtFamily: i.gtFamilyLabel,
        icpScore: i.score.total,
        scoreBreakdown: i.score,
        icpTier: i.icpTier,
        estimatedAcvUsd: i.estimatedAcvUsd,
        primaryPillar: i.primaryPillar.title,
        secondaryPillar: i.secondaryPillar.title,
        likelyCisStack: i.likelyCisStack,
        cisProvenance: i.cisProvenance,
        consultants: i.likelyConsultantTies,
        consultantProvenance: i.consultantProvenance,
        reliability: i.reliability,
        portalLinks: i.portalLinks,
        budgetWindow: i.budgetWindow,
        whyNowTriggers: i.whyNowTriggers,
        buyingCommittee: i.buyingCommittee,
      }));

    const matchedGt = GT_MULTIPLIER_ROLLUPS.filter((g) => {
      if (isTop) return true;
      const hay = `${g.gtId} ${g.label} ${g.region} ${g.sharedServiceWedge} ${g.keyConsultants.join(' ')}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    })
      .slice(0, 6)
      .map((g) => ({
        gtId: g.gtId,
        label: g.label,
        memberCount: g.memberCount,
        totalMeters: g.totalMeters,
        totalPeakMw: g.totalPeakMw,
        estimatedMasterAcvUsd: g.estimatedMasterAcvUsd,
        sharedServiceWedge: g.sharedServiceWedge,
        keyConsultants: g.keyConsultants,
      }));

    const matchedFunding = TEXAS_COOP_FUNDING_AND_TRIGGERS.filter((f) => {
      if (isTop) return true;
      const hay = `${f.program} ${f.agency} ${f.summary} ${f.defenderwareAngle} ${f.targetCoopFilter}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    }).slice(0, 6);

    const matchedPartners = TEXAS_COOP_CHANNEL_PARTNERS.filter((p) => {
      if (isTop) return true;
      const hay = `${p.name} ${p.category} ${p.texasCoopReach} ${p.coSellPlay} ${p.exampleCoops.join(' ')}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    }).slice(0, 6);

    const matchedEvents = TEXAS_COOP_EVENTS_CALENDAR.slice(0, 4);

    // If query matched a specific coop ID directly, include it first
    const directCoop = COOP_GTM_INTEL_BY_ID[q];
    const totalHits = scoredCoops.length + matchedGt.length + matchedFunding.length + matchedPartners.length;

    return {
      output: {
        directMatch: directCoop ? { coopId: directCoop.coop.id, score: directCoop.score, tier: directCoop.icpTier } : undefined,
        scoredCoops,
        gtMultipliers: matchedGt,
        fundingAndTriggers: matchedFunding,
        channelPartners: matchedPartners,
        upcomingEvents: matchedEvents,
      },
      hitCount: totalHits,
      summary: `Ranked ${scoredCoops.length} co-op ICPs, ${matchedGt.length} G&T hubs, ${matchedFunding.length} grant triggers & ${matchedPartners.length} channel partners`,
    };
  }

  return {
    output: { error: `Unknown tool: ${name}` },
    hitCount: 0,
    summary: `Unknown tool ${name}`,
  };
}

export async function runDefenderwareAgent(
  db: DatabaseSync,
  params: {
    agentId: DefenderwareAgentId;
    prompt: string;
    history?: { role: 'user' | 'assistant'; text: string }[];
    focusRepoPath?: string;
  }
): Promise<DefenderwareAgentResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server environment.');
  }

  const agentSpec = DEFENDERWARE_AGENTS[params.agentId] || DEFENDERWARE_AGENTS['gtm-account-dossier'];
  const syncStatus = getGithubSyncStatus(db);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const systemInstruction = `${agentSpec.systemAddendum}

CRITICAL GROUNDING RULES (MANDATORY):
- You have live tool access to the synced GitHub repository "${TARGET_GITHUB_FULL_NAME}" (${syncStatus.fileCount} indexed files, ${syncStatus.chunkCount} FTS5 searchable chunks, commit ${syncStatus.latestCommitSha.slice(0, 7) || 'local'}), our live SQLite database (4,137 fixed assets, 3,441 transmission corridors, 102 Texas electric cooperatives & G&Ts, 18 control centers, OSINT tech signals, and live ERCOT/outage/news feeds), AND Defenderware’s live 5-pillar GTM Playbooks, 102-co-op ICP Scorecard, G&T Multipliers, DOE RMUC / USDA New ERA / TxEF / NRECA RC3 funding ledger, engineering consultant channel map, and saved SQLite CRM deal/contact records.
- ALWAYS call at least 2 relevant tools BEFORE writing your final response (including \`query_defenderware_playbook_and_gtm\` or \`query_coop_icp_funding_and_channels\` for any sales/GTM question) so every utility name, executive, ICP score, grant, vendor, RFP, and Defenderware pitch is grounded in live data — never rely on memory alone.
- Cite exact "${TARGET_GITHUB_FULL_NAME}" file paths (e.g. \`corpus/waves/wave-24/b24_2-coop-derms-4cp.md\`), Defenderware playbooks, and real SQLite/directory entities in your output.
- Explicitly mark proprietary non-public utility telemetry or unlisted internal staff as \`[NON-PUBLIC BOUNDARY]\` instead of fabricating details.
- Format cleanly in publication-grade Markdown with headings, crisp bullet points, and scannable Markdown tables. Do not wrap the whole response in triple backticks.`;

  const priorContext =
    params.history && params.history.length > 0
      ? `\n\nPrior Conversation Context:\n${params.history
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'User' : 'Agent'}: ${m.text.slice(0, 1200)}`)
          .join('\n\n')}\n\n`
      : '';

  const focusHint = params.focusRepoPath
    ? `\nNote: The user specifically highlighted GitHub file \`${params.focusRepoPath}\` — consider reading it with \`read_github_file\`.`
    : '';

  const userInputText = `${priorContext}User Request: ${params.prompt.trim()}${focusHint}`;

  const toolTrace: AgentToolTraceEntry[] = [];
  const citedMap = new Map<string, CitedRepoFile>();

  // Stateless multi-turn tool loop using ai.interactions.create (preserving all prior steps cleanly)
  const accumulatedSteps: unknown[] = [
    { type: 'user_input', content: [{ type: 'text', text: userInputText }] },
  ];

  let finalAnswer = '';
  const maxRounds = 5;

  for (let round = 0; round < maxRounds; round++) {
    const isFinalRound = round === maxRounds - 1;
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: accumulatedSteps as Parameters<typeof ai.interactions.create>[0]['input'],
      system_instruction: systemInstruction,
      tools: isFinalRound ? undefined : AGENT_TOOLS,
      store: false,
    });

    const steps = (interaction.steps ?? []) as Array<Record<string, unknown>>;
    accumulatedSteps.push(...steps);

    const functionCalls = steps.filter(
      (s) => s.type === 'function_call' && typeof s.name === 'string' && typeof s.id === 'string'
    );

    if (functionCalls.length === 0 || isFinalRound) {
      finalAnswer = (interaction.output_text || '').trim();
      break;
    }

    const resultSteps = await Promise.all(
      functionCalls.map(async (call) => {
        const started = Date.now();
        const callName = String(call.name);
        const callId = String(call.id);
        const rawArgs =
          call.arguments && typeof call.arguments === 'object'
            ? (call.arguments as Record<string, unknown>)
            : {};

        try {
          const exec = await executeAgentTool(db, callName, rawArgs, citedMap);
          toolTrace.push({
            tool: callName,
            args: rawArgs,
            hitCount: exec.hitCount,
            summary: exec.summary,
            durationMs: Date.now() - started,
          });
          return {
            type: 'function_result' as const,
            call_id: callId,
            name: callName,
            result: JSON.stringify(exec.output),
          };
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          toolTrace.push({
            tool: callName,
            args: rawArgs,
            hitCount: 0,
            summary: `Error: ${errMsg}`,
            durationMs: Date.now() - started,
          });
          return {
            type: 'function_result' as const,
            call_id: callId,
            name: callName,
            result: JSON.stringify({ error: errMsg }),
          };
        }
      })
    );

    accumulatedSteps.push(...resultSteps);
  }

  if (!finalAnswer) {
    throw new Error('Defenderware GTM agent returned an empty response. Please retry.');
  }

  return {
    agentId: params.agentId,
    agentLabel: agentSpec.label,
    model: 'gemini-helium',
    answer: finalAnswer,
    toolTrace,
    citedRepoFiles: Array.from(citedMap.values()),
    repoCommitSha: syncStatus.latestCommitSha,
    totalIndexedRepoFiles: syncStatus.fileCount,
  };
}
