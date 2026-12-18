import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TEXAS_INVESTMENTS,
  TEXAS_ORG_TREE,
  TEXAS_OSINT_SIGNALS,
  TEXAS_SINGLE_POINT_DEPS,
  TEXAS_SUPPLY_CHAIN,
  TEXAS_VALUE_CHAIN,
  buildTexasOrgTreeHierarchy,
  computeTexasOrgOsintSummary,
  exportTexasInvestmentsCsv,
  exportTexasOrgAndOsintJson,
  exportTexasOsintSignalsCsv,
  exportTexasSupplyChainCsv,
  filterTexasOsintSignals,
  getSignalsForTexasOrgNode,
  getSinglePointsForTexasOrgNode,
  getTexasOrgAncestryPath,
  getTexasOrgChildNodes,
} from './texasOrgOsintCatalog.ts';
import {
  RAW_TEXAS_TECHNOLOGIES,
  TEXAS_TECH_COMPARISON_PRESETS,
  TEXAS_TECH_SUBSYSTEMS,
  buildTexasComparisonCsv,
  buildTexasComparisonJsonExport,
  buildTexasComparisonMarkdown,
  buildTexasComparisonMatrixRows,
  buildTexasTechExportFilename,
  buildTexasTechnologyCatalog,
  buildTexasTechnologyCsv,
  buildTexasTechnologyJsonExport,
  buildTexasTechnologyMarkdownReport,
  classifyTexasVendorGroup,
  computeTexasTechDashboardAnalytics,
  filterAndSortTexasTechnologies,
} from './texasTechCatalog.ts';
import type { ResearchBranch } from '../types.ts';

function hasUniqueIds<T extends { id: string }>(items: T[]): boolean {
  const seen = new Set<string>();
  for (const item of items) {
    if (!item.id || seen.has(item.id)) return false;
    seen.add(item.id);
  }
  return true;
}

describe('Texas Org & OSINT Catalog Integrity (Waves 1–29)', () => {
  it('has unique node IDs and zero dangling parentId references in TEXAS_ORG_TREE', () => {
    assert.ok(TEXAS_ORG_TREE.length >= 25);
    assert.ok(hasUniqueIds(TEXAS_ORG_TREE), 'Duplicate ID detected in TEXAS_ORG_TREE');

    const nodeIds = new Set(TEXAS_ORG_TREE.map((n) => n.id));
    for (const node of TEXAS_ORG_TREE) {
      assert.ok(node.name.trim().length > 0);
      assert.ok(node.website.startsWith('http'), `Invalid website URL on ${node.id}`);
      if (node.parentId !== null) {
        assert.ok(
          nodeIds.has(node.parentId),
          `Dangling parentId '${node.parentId}' on node '${node.id}'`
        );
      }
    }

    const hierarchy = buildTexasOrgTreeHierarchy();
    assert.ok(hierarchy.length >= 2);
    const oncorPath = getTexasOrgAncestryPath('org-oncor');
    assert.ok(oncorPath.length >= 2);
    assert.equal(oncorPath[0].id, 'org-puct');
    assert.equal(oncorPath[oncorPath.length - 1].id, 'org-oncor');

    const ercotChildren = getTexasOrgChildNodes('org-ercot');
    assert.ok(ercotChildren.length >= 4);
  });

  it('validates Wave 22–29 additions across orgs, signals, value chain, supply chain & investments', () => {
    assert.ok(hasUniqueIds(TEXAS_OSINT_SIGNALS));
    assert.ok(hasUniqueIds(TEXAS_SINGLE_POINT_DEPS));
    assert.ok(hasUniqueIds(TEXAS_VALUE_CHAIN));
    assert.ok(hasUniqueIds(TEXAS_SUPPLY_CHAIN));
    assert.ok(hasUniqueIds(TEXAS_INVESTMENTS));

    const orgIds = new Set(TEXAS_ORG_TREE.map((n) => n.id));
    for (const sig of TEXAS_OSINT_SIGNALS) {
      assert.ok(orgIds.has(sig.linkedOrgNodeId), `Unknown linkedOrgNodeId on ${sig.id}`);
      assert.ok(sig.sourceUrl.startsWith('http'), `Invalid sourceUrl on ${sig.id}`);
    }
    for (const dep of TEXAS_SINGLE_POINT_DEPS) {
      assert.ok(orgIds.has(dep.orgNodeId), `Unknown orgNodeId on ${dep.id}`);
    }

    // Confirm Wave 22–34 organizations & signals are searchable
    const wave34Orgs = TEXAS_ORG_TREE.map((o) => `${o.id}:${o.name}:${o.scaleScope}:${o.mandate}`).join(' ');
    for (const needle of [
      'Meta',
      'El Paso',
      'Google',
      'IREN',
      'Bethel',
      'UT Austin',
      'Renew Home',
      'Encore Wire',
      'Powell',
      'LP&L',
      'Antelope Elk',
      'Highland Lakes',
      'Oyster Creek',
      'Bluebonnet',
      'Childress',
      'Long Mott',
      '26-083',
      '205.5 MW',
      'CoServ',
      'Formosa',
      '12.2 GW',
      'LifeCycle Power',
      'Braunig',
      '25RPG025',
      '35,000',
      'ASDCs',
      'Winter DoWP',
      'Freeport LNG',
      'STPNOC',
      'Comanche Peak',
      'Enchanted Rock',
      'Air Liquide',
    ]) {
      assert.ok(wave34Orgs.includes(needle), `Missing Wave 22–46 keyword '${needle}' in TEXAS_ORG_TREE`);
    }

    const saltSignals = filterTexasOsintSignals({ query: 'Moss Bluff' });
    assert.ok(saltSignals.length >= 1);
    const auditSignals = filterTexasOsintSignals({ query: '152/152' });
    assert.ok(auditSignals.length >= 1);
    const powSignals = filterTexasOsintSignals({ query: '24 Hz' });
    assert.ok(powSignals.length >= 1);
    const baseSignals = filterTexasOsintSignals({ query: '500+ MWh' });
    assert.ok(baseSignals.length >= 1);
    const wave32Step = filterTexasOsintSignals({ query: '25RPG025' });
    assert.ok(wave32Step.length >= 1);
    const wave32Egs = filterTexasOsintSignals({ query: 'Fervo' });
    assert.ok(wave32Egs.length >= 1);
    const wave32Ev = filterTexasOsintSignals({ query: 'NEVI' });
    assert.ok(wave32Ev.length >= 1);
    const wave33Stratos = filterTexasOsintSignals({ query: 'Stratos' });
    assert.ok(wave33Stratos.length >= 1);
    const wave34Nogr = filterTexasOsintSignals({ query: 'NOGRR 245' });
    assert.ok(wave34Nogr.length >= 1);
    const wave35Freeport = filterTexasOsintSignals({ query: 'Freeport 675 MW' });
    assert.ok(wave35Freeport.length >= 1);
    const wave36ClassVi = filterTexasOsintSignals({ query: 'Class VI' });
    assert.ok(wave36ClassVi.length >= 1);
    const wave37Dnp3 = filterTexasOsintSignals({ query: 'DNP3 SAv5' });
    assert.ok(wave37Dnp3.length >= 1);
    const wave38Drrs = filterTexasOsintSignals({ query: 'NPRR 1235' });
    assert.ok(wave38Drrs.length >= 1);
    const wave39FormCid = filterTexasOsintSignals({ query: 'Form CI-D' });
    assert.ok(wave39FormCid.length >= 1);
    const wave40Ssci = filterTexasOsintSignals({ query: 'C37.118' });
    assert.ok(wave40Ssci.length >= 1);
    const wave41Delaware = filterTexasOsintSignals({ query: 'NPRR 1108' });
    assert.ok(wave41Delaware.length >= 1);
    const wave42Sb6 = filterTexasOsintSignals({ query: '§25.194' });
    assert.ok(wave42Sb6.length >= 1);
    const wave43Rtca = filterTexasOsintSignals({ query: 'Bulletin 1171' });
    assert.ok(wave43Rtca.length >= 1);
    const wave44Hb4492 = filterTexasOsintSignals({ query: 'HB 4492' });
    assert.ok(wave44Hb4492.length >= 1);
    const wave45MultiSpeak = filterTexasOsintSignals({ query: 'MultiSpeak' });
    assert.ok(wave45MultiSpeak.length >= 1);
    const wave46Pg5 = filterTexasOsintSignals({ query: 'Planning Guide §5' });
    assert.ok(wave46Pg5.length >= 1);
    const wave47Nfpa = filterTexasOsintSignals({ query: 'NFPA 855' });
    assert.ok(wave47Nfpa.length >= 1);
    const wave48Hb2555 = filterTexasOsintSignals({ query: 'HB 2555' });
    assert.ok(wave48Hb2555.length >= 1);
    const wave49Wisun = filterTexasOsintSignals({ query: 'Wi-SUN' });
    assert.ok(wave49Wisun.length >= 1);
    const wave50Msr = filterTexasOsintSignals({ query: 'Natura MSR-1' });
    assert.ok(wave50Msr.length >= 1);
    const wave51Epss = filterTexasOsintSignals({ query: 'EPSS' });
    assert.ok(wave51Epss.length >= 1);
    const wave52Ffr = filterTexasOsintSignals({ query: '59.85 Hz' });
    assert.ok(wave52Ffr.length >= 1);
    const wave53Dlr = filterTexasOsintSignals({ query: 'IEEE 738-2023' });
    assert.ok(wave53Dlr.length >= 1);
    const wave54Polr = filterTexasOsintSignals({ query: '§25.107' });
    assert.ok(wave54Polr.length >= 1);
    const wave55Agc = filterTexasOsintSignals({ query: '4-Second' });
    assert.ok(wave55Agc.length >= 1);
    const wave56Salt = filterTexasOsintSignals({ query: 'Bayou Bend' });
    assert.ok(wave56Salt.length >= 1);
    const wave57Puf = filterTexasOsintSignals({ query: 'PUF' });
    assert.ok(wave57Puf.length >= 1);
    const wave58Nogrr = filterTexasOsintSignals({ query: 'NOGRR 282' });
    assert.ok(wave58Nogrr.length >= 1);
    const wave59Insar = filterTexasOsintSignals({ query: 'InSAR' });
    assert.ok(wave59Insar.length >= 1);
    const wave60Spare = filterTexasOsintSignals({ query: 'SpareConnect' });
    assert.ok(wave60Spare.length >= 1);
    const wave61Gmd = filterTexasOsintSignals({ query: 'TPL-007' });
    assert.ok(wave61Gmd.length >= 1);
    const wave62Floris = filterTexasOsintSignals({ query: 'FLORIS' });
    assert.ok(wave62Floris.length >= 1);
    const wave63Epe = filterTexasOsintSignals({ query: '60363' });
    assert.ok(wave63Epe.length >= 1);

    assert.ok(getSignalsForTexasOrgNode('org-ercot').length >= 1);
    assert.ok(getSinglePointsForTexasOrgNode('org-oncor').length >= 1);
  });

  it('validates positive capex metrics, supply chain lead times & CSV/JSON exports', () => {
    for (const inv of TEXAS_INVESTMENTS) {
      assert.ok(Number.isFinite(inv.capitalBillionUsd) && inv.capitalBillionUsd > 0, `Invalid capex on ${inv.id}`);
      assert.ok(inv.sourceUrl.startsWith('http'), `Invalid URL on ${inv.id}`);
    }
    for (const sc of TEXAS_SUPPLY_CHAIN) {
      assert.ok(sc.leadTimeMonthsMin > 0 && sc.leadTimeMonthsMax >= sc.leadTimeMonthsMin);
      assert.ok(sc.keyOems.length >= 3);
      assert.ok(sc.sourceEvidence.trim().length > 5);
    }
    for (const vc of TEXAS_VALUE_CHAIN) {
      assert.ok(vc.majorParticipants.length >= 3);
      assert.ok(vc.capacityOrThroughputMetric.trim().length > 5);
    }

    const summary = computeTexasOrgOsintSummary();
    assert.equal(summary.totalOrgNodes, TEXAS_ORG_TREE.length);
    assert.equal(summary.totalOsintSignals, TEXAS_OSINT_SIGNALS.length);
    assert.ok(summary.totalTrackedCapexBillionUsd > 200);

    const sigCsv = exportTexasOsintSignalsCsv();
    assert.ok(sigCsv.split('\n').length === TEXAS_OSINT_SIGNALS.length + 1);
    const scCsv = exportTexasSupplyChainCsv();
    assert.ok(scCsv.split('\n').length === TEXAS_SUPPLY_CHAIN.length + 1);
    const invCsv = exportTexasInvestmentsCsv();
    assert.ok(invCsv.split('\n').length === TEXAS_INVESTMENTS.length + 1);

    const jsonBundle = JSON.parse(exportTexasOrgAndOsintJson());
    assert.equal(jsonBundle.summary.totalOrgNodes, TEXAS_ORG_TREE.length);
    assert.equal(jsonBundle.capitalInvestments.length, TEXAS_INVESTMENTS.length);
  });
});

describe('Texas Technology Catalog Integrity (Waves 1–31)', () => {
  const sampleBranches: ResearchBranch[] = [
    {
      id: 'b2_2',
      code: 'B2.2',
      domainId: 'dom-renewables',
      wave: 2,
      title: 'Solar, BESS GFM & Bethel CAES LDES',
      targetTable: 'fixed_assets',
      status: 'completed',
      grounding: 'grounded_live',
      summary: 'ERCOT grid-forming BESS, UNIFI V3, WSL EPS metering & Apex Bethel 317 MW CAES.',
      markdownPath: 'corpus/waves/wave-02/b2_2.md',
      wordCount: 420,
      entityCount: 15,
      citationCount: 4,
      updatedAt: '2026-12-18T00:00:00Z',
    },
    {
      id: 'b8_3',
      code: 'B8.3',
      domainId: 'dom-tech-sim',
      wave: 8,
      title: 'PyPSA-USA, OpenDSS & HELICS Co-Simulation',
      targetTable: 'provenance_sources',
      status: 'completed',
      grounding: 'grounded_registry',
      summary: '6,641-bus PyPSA export, EPRI OpenDSS QSTS, HELICS 2k Tx + 1M Dist, 108/108 QA.',
      markdownPath: 'corpus/waves/wave-08/b8_3.md',
      wordCount: 380,
      entityCount: 29,
      citationCount: 6,
      updatedAt: '2026-12-18T00:00:00Z',
    },
  ];

  it('has unique IDs, valid subsystem references, citations & Wave 22–31 entries', () => {
    assert.ok(RAW_TEXAS_TECHNOLOGIES.length >= 24);
    assert.ok(hasUniqueIds(RAW_TEXAS_TECHNOLOGIES), 'Duplicate ID detected in RAW_TEXAS_TECHNOLOGIES');

    const subsystemIds = new Set(TEXAS_TECH_SUBSYSTEMS.map((s) => s.id));
    for (const tech of RAW_TEXAS_TECHNOLOGIES) {
      assert.ok(subsystemIds.has(tech.layerId), `Unknown layerId '${tech.layerId}' on '${tech.id}'`);
      assert.ok(tech.sampleCitations.length >= 1, `Missing citation on '${tech.id}'`);
      for (const cit of tech.sampleCitations) {
        assert.ok(cit.url.startsWith('http'), `Invalid citation URL on '${tech.id}'`);
      }
      assert.ok(classifyTexasVendorGroup(tech.vendorOrStandard).length > 0);
    }

    const techIds = new Set(RAW_TEXAS_TECHNOLOGIES.map((t) => t.id));
    for (const preset of TEXAS_TECH_COMPARISON_PRESETS) {
      assert.ok(preset.techIds.length >= 3);
      for (const tid of preset.techIds) {
        assert.ok(techIds.has(tid), `Preset '${preset.id}' references missing tech '${tid}'`);
      }
    }

    const catalog = buildTexasTechnologyCatalog(sampleBranches, { b2_2: 15, b8_3: 29 });
    assert.equal(catalog.length, RAW_TEXAS_TECHNOLOGIES.length);

    for (const term of [
      'Bethel',
      'V2G',
      'Long Mott',
      'RTDS',
      'PoW',
      'ICCP',
      'DRSP-Net',
      '205.5 MW',
      'Childress',
      '25RPG025',
      'Fervo',
      'NEVI',
      'Robotaxi',
      '12.2 GW',
      'Eastern Backbone',
      'ASDC',
      'HELICS',
      'StratMap',
      'Texas7k',
      'EIA-930',
      'Green Button Connect',
      'CIP-014-4',
      'DNP3 SAv5',
      'Southern Spirit',
      'NPRR 1235',
      'PUCT 54584',
      'ACSS',
      'Chalybe',
      'TCOS',
      'HyVelocity',
      '58481',
      'RTCA',
      'SEMI F47',
      'UPW',
      'IP68',
      'MultiSpeak',
      'NPRR 1014',
      'CIM',
      'Brownfield',
      'USACE',
      'Clean-Air GIS',
      'Subchapter M',
      'Planning Guide §5',
      'NFPA 855',
      'UL 9540A',
      'OCAPS',
      'GSEC',
      'Wi-SUN',
      'ANSI C12.22',
      'Last-Gasp',
      'WSCR',
      'RULIS',
      '43 TAC §21',
      'Natura',
      'FLiBe',
      'W40–W45',
      '59.85 Hz',
      '§117.8100',
      'Volt-VAR',
      'XLPE',
      'OPGW-DTS',
      '§39.169',
      'Blue Ammonia',
      'POLR',
      '63–80 kA',
      'BAL-001-2',
      'TACC',
      'Bayou Bend',
      'CIP-013',
      'CIP-015',
      'INSM',
      'Ice Bank',
      'MVR',
      'FEOC',
      'Hempstead',
      'PSCAD',
      'ZVRT',
      '150 mph',
      'UV Corona',
      'SCUC',
      'MILP',
      'InSAR',
      'Sentinel-1',
      'SERVM',
      'SpareConnect',
      'FEMA 500-Yr',
      'TPL-007',
      '§106.511',
      '1.27x',
      'IEC 61850-9-2',
      'TW87',
      'SOFC',
      'FLORIS',
      'MMC-VSC',
      '60363',
    ]) {
      assert.ok(
        filterAndSortTexasTechnologies(catalog, { search: term }).length >= 1,
        `Expected Wave 22–63 tech search match for '${term}'`
      );
    }
  });

  it('computes dashboard analytics and generates valid CSV, Markdown & JSON exports', () => {
    const catalog = buildTexasTechnologyCatalog(sampleBranches, { b2_2: 15, b8_3: 29 });
    const analytics = computeTexasTechDashboardAnalytics(catalog);

    assert.equal(analytics.totals.totalSystems, catalog.length);
    assert.equal(analytics.totals.subsystemCount, TEXAS_TECH_SUBSYSTEMS.length);
    assert.ok(analytics.totals.uniqueCitations >= 15);
    assert.ok(analytics.bySubsystem.length === TEXAS_TECH_SUBSYSTEMS.length);
    assert.ok(analytics.byLifecycle.reduce((acc, r) => acc + r.count, 0) === catalog.length);

    const compareSubset = catalog.slice(0, 4);
    const matrixRows = buildTexasComparisonMatrixRows(compareSubset);
    assert.ok(matrixRows.length >= 10);
    assert.ok(matrixRows.some((r) => r.differs));

    const csv = buildTexasTechnologyCsv(catalog);
    assert.equal(csv.split('\n').length, catalog.length + 1);

    const md = buildTexasTechnologyMarkdownReport(catalog);
    assert.ok(md.includes('# Texas Energy Digital Twin'));

    const compareMd = buildTexasComparisonMarkdown(compareSubset);
    assert.ok(compareMd.includes('Specification Attribute'));

    const compareCsv = buildTexasComparisonCsv(compareSubset, true);
    assert.ok(compareCsv.split('\n').length >= 2);

    const jsonAll = JSON.parse(buildTexasTechnologyJsonExport(catalog));
    assert.equal(jsonAll.totalRecords, catalog.length);

    const jsonCompare = JSON.parse(buildTexasComparisonJsonExport(compareSubset, true));
    assert.equal(jsonCompare.comparedSystemsCount, compareSubset.length);

    assert.ok(buildTexasTechExportFilename('csv').endsWith('.csv'));
  });
});
