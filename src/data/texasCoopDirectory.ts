import { TEXAS_GT_AND_MAJOR_COOPS } from './texasCoopProfilesGtAndMajor.ts';
import { TEXAS_REGIONAL_COOPS } from './texasCoopProfilesRegional.ts';
import {
  TEXAS_COOP_MEETINGS_AND_ADVISORIES,
  TEXAS_COOP_RFPS_AND_PPAS,
  TEXAS_COOP_STATUTES,
  type AmiVendor,
  type CoopBranchLocation,
  type CoopMeetingAndAdvisory,
  type CoopRegion,
  type CoopRfpAndPpa,
  type CoopType,
  type DermsStatus,
  type TexasCoopProfile,
  type TexasCoopStatute,
} from './texasCoopTypes.ts';

export type {
  AmiVendor,
  CoopBranchLocation,
  CoopMeetingAndAdvisory,
  CoopRegion,
  CoopRfpAndPpa,
  CoopType,
  DermsStatus,
  TexasCoopProfile,
  TexasCoopStatute,
};

export {
  TEXAS_COOP_MEETINGS_AND_ADVISORIES,
  TEXAS_COOP_RFPS_AND_PPAS,
  TEXAS_COOP_STATUTES,
};

export const TEXAS_COOP_DIRECTORY: TexasCoopProfile[] = [
  ...TEXAS_GT_AND_MAJOR_COOPS,
  ...TEXAS_REGIONAL_COOPS,
];

export const TEXAS_COOP_SUMMARY = (() => {
  const distCoops = TEXAS_COOP_DIRECTORY.filter((c) => c.coopType === 'Distribution');
  const gtCoops = TEXAS_COOP_DIRECTORY.filter((c) => c.coopType === 'G&T');
  const totalHouseholds = distCoops.reduce((s, c) => s + c.householdsServed, 0);
  const totalMeters = distCoops.reduce((s, c) => s + c.metersTotal, 0);
  const totalLineMiles = distCoops.reduce((s, c) => s + c.distributionLineMiles, 0);
  const totalSubstations = TEXAS_COOP_DIRECTORY.reduce((s, c) => s + c.substationsOwned, 0);
  const totalBessMw = TEXAS_COOP_DIRECTORY.reduce((s, c) => s + c.bessMicrogridMw, 0);
  const totalBranchLocations = TEXAS_COOP_DIRECTORY.reduce((s, c) => s + c.branchOffices.length, 0);
  const activeDermsCount = TEXAS_COOP_DIRECTORY.filter(
    (c) => c.dermsStatus === 'Production' || c.dermsStatus === 'Pilot' || c.dermsStatus === 'RFP / Procurement'
  ).length;
  const fiberEnabledCount = TEXAS_COOP_DIRECTORY.filter(
    (c) => !c.broadbandFiberPartner.toLowerCase().includes('regional isp / middle-mile')
  ).length;

  return {
    totalOrgs: TEXAS_COOP_DIRECTORY.length,
    distributionCount: distCoops.length,
    gtCount: gtCoops.length,
    totalHouseholds,
    totalMeters,
    totalLineMiles,
    totalSubstations,
    totalBessMw,
    totalBranchLocations,
    activeDermsCount,
    fiberEnabledCount,
    rfpPpaCount: TEXAS_COOP_RFPS_AND_PPAS.length,
    meetingsAdvisoriesCount: TEXAS_COOP_MEETINGS_AND_ADVISORIES.length,
    statutesCount: TEXAS_COOP_STATUTES.length,
  };
})();
