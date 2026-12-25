import {
  TEXAS_COOP_DIRECTORY,
  TEXAS_COOP_MEETINGS_AND_ADVISORIES,
  TEXAS_COOP_RFPS_AND_PPAS,
  type CoopMeetingAndAdvisory,
  type CoopRfpAndPpa,
  type TexasCoopProfile,
} from './texasCoopDirectory.ts';

export interface GtFamilyMeta {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  region: string;
  hqLat: number;
  hqLon: number;
}

export const GT_FAMILY_META: Record<string, GtFamilyMeta> = {
  'coop-gt-brazos': {
    id: 'coop-gt-brazos',
    label: 'Brazos Electric G&T (16 Member Co-ops)',
    shortLabel: 'Brazos G&T',
    color: '#ff6b00',
    region: 'ERCOT North/Central',
    hqLat: 31.5493,
    hqLon: -97.1467,
  },
  'coop-gt-lcra': {
    id: 'coop-gt-lcra',
    label: 'LCRA / LCRA TSC Wholesale & Transmission',
    shortLabel: 'LCRA TSC',
    color: '#06b6d4',
    region: 'ERCOT Central/Hill Country',
    hqLat: 30.2896,
    hqLon: -97.6845,
  },
  'coop-gt-stec': {
    id: 'coop-gt-stec',
    label: 'South Texas Electric Cooperative (STEC G&T)',
    shortLabel: 'STEC G&T',
    color: '#f59e0b',
    region: 'ERCOT South/Valley',
    hqLat: 28.9189,
    hqLon: -97.1072,
  },
  'coop-gt-gsec': {
    id: 'coop-gt-gsec',
    label: 'Golden Spread Electric Cooperative (GSEC G&T)',
    shortLabel: 'Golden Spread',
    color: '#eab308',
    region: 'Dual-RTO Panhandle/Permian',
    hqLat: 35.2220,
    hqLon: -101.8313,
  },
  'coop-gt-rayburn': {
    id: 'coop-gt-rayburn',
    label: 'Rayburn Country Electric Cooperative (G&T)',
    shortLabel: 'Rayburn G&T',
    color: '#a855f7',
    region: 'ERCOT Northeast DFW',
    hqLat: 32.9312,
    hqLon: -96.4597,
  },
  'coop-gt-etec': {
    id: 'coop-gt-etec',
    label: 'East Texas Electric Cooperative (ETEC G&T)',
    shortLabel: 'ETEC G&T',
    color: '#22c55e',
    region: 'MISO/SPP/ERCOT East TX',
    hqLat: 31.6035,
    hqLon: -94.6555,
  },
  'coop-gt-ntec': {
    id: 'coop-gt-ntec',
    label: 'Northeast Texas Electric Cooperative (NTEC G&T)',
    shortLabel: 'NTEC G&T',
    color: '#10b981',
    region: 'SPP Northeast TX',
    hqLat: 32.5007,
    hqLon: -94.7405,
  },
  'coop-gt-texla': {
    id: 'coop-gt-texla',
    label: 'Tex-La Electric Cooperative (G&T)',
    shortLabel: 'Tex-La G&T',
    color: '#14b8a6',
    region: 'ERCOT East TX',
    hqLat: 31.6035,
    hqLon: -94.6455,
  },
  'coop-gt-san-miguel': {
    id: 'coop-gt-san-miguel',
    label: 'San Miguel Electric Cooperative (G&T)',
    shortLabel: 'San Miguel G&T',
    color: '#fb7185',
    region: 'ERCOT South TX',
    hqLat: 28.7044,
    hqLon: -98.4767,
  },
  'coop-gt-wfec': {
    id: 'coop-gt-wfec',
    label: 'Western Farmers Electric Cooperative (WFEC)',
    shortLabel: 'WFEC (SPP)',
    color: '#38bdf8',
    region: 'SPP North Panhandle',
    hqLat: 35.0725,
    hqLon: -98.2436,
  },
  'coop-gt-independent': {
    id: 'coop-gt-independent',
    label: 'Independent / WECC / Bilateral TX Co-ops',
    shortLabel: 'Independent / WECC',
    color: '#94a3b8',
    region: 'WECC / Bilateral Seams',
    hqLat: 31.45,
    hqLon: -103.50,
  },
};

export function resolveCoopGtFamilyId(coop: TexasCoopProfile): string {
  if (coop.coopType === 'Statewide Association') return 'coop-tec-statewide';
  if (coop.coopType === 'G&T') return coop.id;

  const up = `${coop.upstreamGt} ${coop.wholesaleSuppliers.join(' ')}`.toLowerCase();
  if (up.includes('brazos')) return 'coop-gt-brazos';
  if (up.includes('lcra')) return 'coop-gt-lcra';
  if (up.includes('south texas electric') || /\bstec\b/.test(up)) return 'coop-gt-stec';
  if (up.includes('golden spread') || /\bgsec\b/.test(up)) return 'coop-gt-gsec';
  if (up.includes('rayburn')) return 'coop-gt-rayburn';
  if (up.includes('tex-la') || up.includes('texla')) return 'coop-gt-texla';
  if (up.includes('northeast texas') || /\bntec\b/.test(up)) return 'coop-gt-ntec';
  if (up.includes('east texas electric') || /\betec\b/.test(up)) return 'coop-gt-etec';
  if (up.includes('western farmers') || /\bwfec\b/.test(up)) return 'coop-gt-wfec';
  if (up.includes('san miguel')) return 'coop-gt-san-miguel';
  return 'coop-gt-independent';
}

export function getGtFamilyMeta(familyId: string): GtFamilyMeta {
  return GT_FAMILY_META[familyId] || GT_FAMILY_META['coop-gt-independent'];
}

export interface CoopGtSupplyLink {
  id: string;
  gtId: string;
  gtName: string;
  memberId: string;
  memberName: string;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  color: string;
  peakLoadMw: number;
  contractType: string;
}

export const TEXAS_COOP_GT_LINKS: CoopGtSupplyLink[] = (() => {
  const gtById = new Map<string, TexasCoopProfile>();
  for (const c of TEXAS_COOP_DIRECTORY) {
    if (c.coopType === 'G&T') gtById.set(c.id, c);
  }
  const links: CoopGtSupplyLink[] = [];
  for (const coop of TEXAS_COOP_DIRECTORY) {
    if (coop.coopType !== 'Distribution') continue;
    const gtId = resolveCoopGtFamilyId(coop);
    const gt = gtById.get(gtId);
    if (!gt) continue;
    const meta = getGtFamilyMeta(gtId);
    links.push({
      id: `gtlink-${gt.id}-${coop.id}`,
      gtId: gt.id,
      gtName: gt.shortName,
      memberId: coop.id,
      memberName: coop.shortName,
      fromLat: gt.lat,
      fromLon: gt.lon,
      toLat: coop.lat,
      toLon: coop.lon,
      color: meta.color,
      peakLoadMw: coop.peakLoadMw,
      contractType: coop.wholesaleContractType,
    });
  }
  return links;
})();

export function getCoopRfps(coopId: string, gtId?: string): CoopRfpAndPpa[] {
  return TEXAS_COOP_RFPS_AND_PPAS.filter(
    (r) => r.coopId === coopId || (gtId && r.coopId === gtId)
  );
}

export function getCoopMeetings(coopId: string, gtId?: string): CoopMeetingAndAdvisory[] {
  return TEXAS_COOP_MEETINGS_AND_ADVISORIES.filter(
    (m) => m.coopId === coopId || (gtId && m.coopId === gtId) || m.coopId === 'coop-tec-statewide'
  );
}

/**
 * Compute equivalent geographic footprint radius in meters from serviceAreaSqKm
 * clamped to realistic visual bounds on the Texas map (8 km to 95 km radius).
 */
export function computeCoopFootprintRadiusMeters(coop: TexasCoopProfile): number {
  if (coop.coopType === 'G&T') return 36_000;
  if (coop.coopType === 'Statewide Association') return 22_000;
  const sqKm = Math.max(250, coop.serviceAreaSqKm || 2500);
  const rawMeters = Math.sqrt(sqKm / Math.PI) * 1000;
  return Math.round(Math.min(92_000, Math.max(10_000, rawMeters * 0.82)));
}

export function buildCoopIssuesAndChallenges(coop: TexasCoopProfile): string[] {
  const issues: string[] = [...coop.modernizationRequirements];
  const tp = coop.territoryProfile;
  if (tp === 'High-Growth Exurban') {
    issues.push('Rapid suburban housing & data-center feeder growth straining substation transformer lead times (100–160 weeks)');
  } else if (tp === 'Permian / Oilfield Industrial') {
    issues.push('High oilfield electrification, SWD pump step-loads, and West TX 345/765 kV voltage ride-through constraints');
  } else if (tp === 'Coastal / Valley Boom') {
    issues.push('Hurricane & coastal salt-fog corrosion hardening, RGV 345 kV import bottlenecks, and high summer peak cooling');
  } else if (tp === 'Panhandle Wind & Ag') {
    issues.push('Wildfire PSPS & high-wind pole hardening (Smokehouse Creek lessons), irrigation 4CP peaks, and ERCOT/SPP seams');
  } else if (tp === 'Piney Woods / East TX') {
    issues.push('Dense timber vegetation management, severe convective storm/hurricane restoration, and MISO/SPP/ERCOT multi-RTO coordination');
  } else if (tp === 'Wholesale G&T') {
    issues.push('Wholesale generation/BESS capital financing (USDA New ERA / RUS), member load-growth hedging, and ERCOT/SPP resource adequacy');
  }
  if (coop.upstreamGt.toLowerCase().includes('brazos') && coop.coopType === 'Distribution') {
    issues.push('Post-Brazos Chapter 11 transition to independent bilateral ERCOT wholesale PPAs & QSE credit/collateral management');
  }
  if (coop.dermsStatus === 'Planned' || coop.dermsStatus === 'RFP / Procurement') {
    issues.push(`Active DERMS procurement gap (${coop.dermsStatus}): scaling rooftop solar/BESS telemetry & 4CP automated peak shaving`);
  }
  return Array.from(new Set(issues)).slice(0, 6);
}

export function getGtMemberCoops(gtId: string): TexasCoopProfile[] {
  if (gtId === 'coop-tec-statewide') {
    return TEXAS_COOP_DIRECTORY.filter((c) => c.coopType === 'G&T' || c.coopType === 'Distribution');
  }
  return TEXAS_COOP_DIRECTORY.filter(
    (c) => c.coopType === 'Distribution' && resolveCoopGtFamilyId(c) === gtId
  ).sort((a, b) => b.metersTotal - a.metersTotal);
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildCoopSearchTokens(coop: TexasCoopProfile): string[] {
  const stopWords = new Set(['electric', 'cooperative', 'coop', 'co-op', 'inc', 'texas', 'power', 'energy', 'utility', 'system', 'service', 'county', 'valley', 'south', 'north', 'east', 'west', 'central']);
  const raw = `${coop.shortName} ${coop.name}`.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ');
  const tokens = raw.split(/\s+/).filter((w) => w.length >= 4 && !stopWords.has(w));
  const fullShort = coop.shortName.toLowerCase().replace(/\bec\b/g, '').trim();
  const out = new Set<string>(tokens);
  if (fullShort.length >= 4) out.add(fullShort);
  return Array.from(out);
}

export interface MatchedCoopAssets {
  substations: import('../types.ts').FixedAsset[];
  generationAndShared: import('../types.ts').FixedAsset[];
  corridors: import('../types.ts').TransmissionCorridor[];
}

export function matchCoopInfrastructure(
  coop: TexasCoopProfile,
  fixedAssets: import('../types.ts').FixedAsset[],
  corridors: import('../types.ts').TransmissionCorridor[]
): MatchedCoopAssets {
  const tokens = buildCoopSearchTokens(coop);
  const counties = new Set(
    coop.countiesServed.map((c) => c.toLowerCase().replace(/\s+county$/i, '').trim())
  );
  const radiusKm = Math.max(28, computeCoopFootprintRadiusMeters(coop) / 1000);

  const scoredSubs: { asset: import('../types.ts').FixedAsset; score: number }[] = [];
  const scoredGen: { asset: import('../types.ts').FixedAsset; score: number }[] = [];

  for (const a of fixedAssets) {
    const hay = `${a.name} ${a.operator}`.toLowerCase();
    const aCounty = (a.county || '').toLowerCase().replace(/\s+county$/i, '').trim();
    const directToken = tokens.some((t) => hay.includes(t));
    const countyHit = aCounty.length > 0 && counties.has(aCounty);
    const distKm = haversineKm(coop.lat, coop.lon, a.lat, a.lon);
    const nearHit = distKm <= radiusKm;

    if (!directToken && !countyHit && !nearHit) continue;
    const score = (directToken ? 100 : 0) + (countyHit ? 30 : 0) + Math.max(0, 25 - distKm / 3);

    if (a.category === 'substation') {
      scoredSubs.push({ asset: a, score });
    } else {
      scoredGen.push({ asset: a, score });
    }
  }

  scoredSubs.sort((a, b) => b.score - a.score);
  scoredGen.sort((a, b) => b.score - a.score);

  const scoredLines: { line: import('../types.ts').TransmissionCorridor; score: number }[] = [];
  for (const line of corridors) {
    const hay = `${line.name} ${line.owner}`.toLowerCase();
    const directToken = tokens.some((t) => hay.includes(t));
    const midLat = (line.fromLat + line.toLat) / 2;
    const midLon = (line.fromLon + line.toLon) / 2;
    const distKm = Math.min(
      haversineKm(coop.lat, coop.lon, line.fromLat, line.fromLon),
      haversineKm(coop.lat, coop.lon, line.toLat, line.toLon),
      haversineKm(coop.lat, coop.lon, midLat, midLon)
    );
    const nearHit = distKm <= radiusKm * 0.9;
    if (!directToken && !nearHit) continue;
    const score = (directToken ? 100 : 0) + Math.max(0, 30 - distKm / 3) + (line.voltageKv || 0) / 50;
    scoredLines.push({ line, score });
  }
  scoredLines.sort((a, b) => b.score - a.score);

  return {
    substations: scoredSubs.slice(0, 24).map((x) => x.asset),
    generationAndShared: scoredGen.slice(0, 16).map((x) => x.asset),
    corridors: scoredLines.slice(0, 24).map((x) => x.line),
  };
}

