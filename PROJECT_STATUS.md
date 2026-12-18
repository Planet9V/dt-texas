# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T08:19:00Z  
**Repository:** `Planet9V/dt-texas` (`main` local; PR #1 open at `https://github.com/Planet9V/dt-texas/pull/1` from `autonomous/phase-b-waves`)  
**Maintainer / Release Shepherd:** `verifier-pm`  
**Database Integrity:** `0` broken FKs (`PRAGMA foreign_key_check`) · `0` out-of-bounds coordinates (Texas bounds: `lat 25.7..36.6`, `lon -106.7..-93.4`) · `allGatesPassed: true`

---

## 1. 12-Hour Balanced Execution Plan & Milestone Checklist

| Window | Milestone | Owner(s) | Status |
|---|---|---|---|
| **H0–H1** | Foundation SQLite 10-table DB (`texas_grid.db`), Wave 1–2 baseline (8 branches, 194 entities), Docker `dt-texas-web` stack on port `3040` | Seed / Infra | [x] Completed |
| **H1–H2** | Operational pipeline: `scripts/ingest-queue.ts` (mtime-ordered queue + bounds/FK gate), `scripts/backup-db.ts` (`.json.gz` gzip compression + 5-file retention), `PROJECT_STATUS.md` | `@verifier-pm` | [x] Completed |
| **H2–H4** | Phase A UI & Server Parity: `/api/config`, `/api/imagery`, `/api/imagery/:assetId`, `/api/backups`, `GoogleMaps3DTwin.tsx` (`gmp-map-3d` + presets), enhanced `FacilityImageryView.tsx`, `DigitalTwinMap.tsx` toggle | `@platform-ui-3d` + `@verifier-pm` | [x] Completed |
| **H2–H5** | 23-Stage Analytics Pipeline (`refresh-all-analytics.ts`, `6.82s`, `108.6 KB` bundle) + Ownership HHI (`250`), County 5-Band Hazard (`254/254`), Generator Vintage/Retirement (`372.6 GW`) & 5-Layer KML | `@data-ingestor` + `@verifier-pm` | [x] Completed (`31/31` Collector Tests Pass) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (`5/5` tests) + Waves 3–37 (**140/140 Completed Branches · 12/12 domains 100% healthy**, `41,328` words, `158` citations) | `@osint-researcher` + `@verifier-pm` | [x] Waves 3–37 Completed (`140/140`) |
| **H3–H6** | Full Simulation Suite (33 Engine Suites): FTA, DC Flow, BESS RTC+B, Weymouth Gas, Nuclear/H2, 765 kV SCR/SynCon, Black-Start, DAC Flex, Feeder Hosting, HELICS T&D, E-LNG/Crypto, P–V/Q–V & Extreme Weather | `@platform-fault-sim` | [x] Completed (`89/89` Engine Tests Pass) |
| **H6–H12** | Phase B–J Live on `:3040` (`index-DbtatPCk.js`): `BessRtcRevenueAndSocLab`, `GasPipelineAndNuclearH2Lab`, `Permian765KvAndBlackStartLab`, `/api/analytics/{curtailment,gas-water,queue-tef,transmission-gtc}`, `ModuleErrorBoundary` | `@platform-ui-3d` + `@verifier-pm` | [x] Completed & Live on `:3040` (`125/125` Tests!) |
| **H12+** | Phase K (7 standalone views ready) + Wave 38 (`DRRS`, `ADER 53911`, `Permian Water`, `LRGV 345 kV`) + DRRS/LDES Engine | All + `@verifier-pm` | [ ] In Progress (Phase K, Wave 38) |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `140 / 140` (`100.0%` across Waves 1–37 · **12 / 12 Texas Domains at 100% Healthy!**; Wave 38 `4` branches queued)
- **Total Corpus Words:** `41,328`
- **Canonical Entities:** `21,384` across `10` tables (`6,217+` substations, `1,716` generation plants, `5,033` corridors, `40+` AI/data center & mega-load campuses, `60+` cascade arcs)
- **Verified Provenance Sources:** `158` (`148` unique URLs across `95+` distinct hostnames)
- **Live Open Data Streams:** `6 / 9` connected (`EIA_API_KEY` wired in Docker `eiaEnabled: true`; `bundle` normalizes status to `key_required`)
- **Open-Source Totality:** `80%` Public / `20%` CEII Proprietary Boundary
- **Graph, Ownership, Hazard, Vintage & Sim Exports:** `23/23` analytics stages (`108.6 KB` bundle); `HHI=250` across `767` owners (`tx_ownership_and_supplychain_audit.json`); `254/254` county 5-band hazard scores (`tx_county_hazard_exposure.json`); `372,583 MW` fleet vintage & `38.6 GW` >=345 kV brownfield risk (`tx_generator_vintage_and_retirement_risk.json`); `50,913 MW` LFL; `115.3 GW` Wind+Solar vs `20.6 GW` BESS; `166.5 GW` Gas-Water nexus; `$507.7M` TxEF CBG + `$1.95B` SB 6; `7` GTCs; `4`-BA EIA-930/BAT seam audit; All-TX PyPSA + MATPOWER (`data/sim/`, `2.2 MB`)
- **Broken Foreign Keys:** `0` · **Test Suite:** `125 / 125` tests passing (`89/89` simulation engines + `31/31` collectors + `5/5` catalogs)

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 7,960 | 6,217+ subs across 254/254 TX counties (incl. Golden Pass/Sabine 230 kV, Goldsmith Stratos 345 kV, Permian 765 kV), 1,716 gen plants, DC ties |
| `imagery_and_views` | 7,960 | Bound 1:1 to `fixed_assets` (`100%` valid Google Earth/Maps/Street View URLs across 8 zones & 254 counties) |
| `transmission_corridors` | 5,033 | CREZ 345 kV, 765 kV STEP, HIFLD 69/138/345 kV lines (5,032/5,033 topology-linked), gas trunklines |
| `provenance_sources` | 158 | 95+ distinct hostnames: ERCOT, EIA-930, TxGIO StratMap, TAMU Grid, FERC/NERC CIP-014-4, RRC Class VI, DOE, PUCT, USGS, HIFLD, OSM |
| `der_and_loads` | 104 | Freeport e-LNG `675 MW`, Calpine Baytown `2 MTA` CCS, CenterPoint `12.2 GW`, Stratos `500 kt/yr` DAC, Base Power VPP, petrochem CHP, salt caverns |
| `org_and_osint_entities` | 83 | ERCOT, PUCT, RRC, TDSPs, STP Nuclear Operating Co., Freeport LNG e-LNG, ExxonMobil LCS/Calpine CCS, Potomac IMM, 1PointFive, TxGIO, TAMU |
| `infra_constraints` | 64 | SMT GBC/DMD, FFSS/Oncor Set 1/2 `$2.363B`, CIP-014-4/EOP-005, Summer 2026 Batch Zero, CenterPoint ADMS/IGSD, RRC Class VI, ERS/CLR ICCP, HVDC/VFT, Comanche/STP GDC-17 |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint (`12.2 GW` + GHRI + ADMS/IGSD), AEP TX, TNMP, Austin Energy, CPS Energy, PEC (`99.43%` AMI across 10.03M meters) |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 15 / 4 | 4,468 | 265 | 15 | 100% | HEALTHY |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 10 / 4 | 3,196 | 785 | 13 | 100% | HEALTHY |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 11 / 4 | 2,790 | 2,463 | 11 | 100% | HEALTHY |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 19 / 4 | 6,174 | 17,467 | 21 | 100% | HEALTHY |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 14 / 4 | 3,787 | 39 | 16 | 100% | HEALTHY |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 13 / 4 | 3,480 | 30 | 16 | 100% | HEALTHY |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 8 / 4 | 2,300 | 56 | 10 | 100% | HEALTHY |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 17 / 4 | 4,674 | 36 | 18 | 100% | HEALTHY |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 7 / 4 | 2,428 | 15 | 6 | 100% | HEALTHY |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 9 / 4 | 2,652 | 22 | 12 | 100% | HEALTHY |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 10 / 4 | 3,296 | 25 | 10 | 100% | HEALTHY |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 7 / 4 | 2,083 | 32 | 10 | 100% | HEALTHY |

### Wave Schedule (Waves 1–37)

| Wave | Focus | Branches | Words | Entities | Citations | Status |
|---:|---|---:|---:|---:|---:|---|
| 1–12 | Core Statewide Foundation, Bulk Collectors, OSINT & QA Certification (`b1_1`–`b12_2`) | 40 / 40 | 13,404 | 21,056 | 57 | Completed (`40/40`) |
| 13–21 | Deep Texas Grid Expansions: LNG/H2, RTC+B, LPT, AI/Fabs, SMR, Seams, SB 6, CDR, LTE, CCNs, Ports (`C13.*`–`C21.*`) | 36 / 36 | 9,189 | 79 | 36 | Completed (`76/76`) |
| 22–34 | HyVelocity, Bethel CAES, Stargate 1 GW, Dow Xe-100, Base Power VPP, 765 kV STEP, Stratos DAC, StratMap, HELICS (`C22.*`–`C34.*`) | 52 / 52 | 13,743 | 137 | 53 | Completed (`128/128`) |
| 35 | SMT GBC/DMD, Freeport 675 MW e-LNG, ERCOT FFSS/Oncor `$2.363B`, NERC CIP-014-4/EOP-005 (`C35.*`) | 4 / 4 | 1,667 | 5 | 4 | Completed (`132/132`) |
| 36 | ERCOT Summer 2026 91.1 GW Peak, CenterPoint ADMS/IGSD, RRC Class VI/16 MTA CCS, Gulf 15 Bcf/d LNG/SPP Seams (`C36.*`) | 4 / 4 | 1,658 | 7 | 4 | Completed (`136/136`) |
| 37 | ERCOT ERS/CLR 2s ICCP, NERC CIP-005/010 DNP3 SAv5, HVDC/VFT Interties, Comanche Peak & STP 345 kV GDC-17 (`C37.*`) | 4 / 4 | 1,667 | 5 | 4 | Completed (`140/140`) |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA), DC Flow, 765 kV & Black-Start** | `texasFaultTreeEngine.ts`, `texasPowerFlowDcSolver.ts`, `DcPowerFlowAndN1Lab.tsx`, `texasPermian765KvStabilityAndSyncCondenserEngine.ts`, `texasBlackStartRestorationSequenceEngine.ts`, `Permian765KvAndBlackStartLab.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): FTA, DC `B·θ=P`, 765 kV STEP SCR/SynCon + 5-island Black-Start (`Permian765KvAndBlackStartLab`) |
| **LOLP / ELCC / 4CP, N-1 Scorer, Distribution & Reactive P–V/Q–V** | `texasGridReliabilityMetrics.ts`, `texasDistributionFeederAndAmiHostingEngine.ts`, `texasHelicsTdCoSimulationBridgeEngine.ts`, `texasReactiveVoltageAndCapacitorBankEngine.ts` | [x] Completed | `ReliabilityMetrics` live + Feeder Hosting, HELICS T&D & P–V/Q–V Reactive Stability engines tested (`89/89`) |
| **254-County Explorer, Gas Hydraulics, Nuclear/H2 & DER/VPP** | `TexasCountyExplorer.tsx`, `GasWaterNexusView.tsx`, `DerVppSmartMeterView.tsx`, `texasGasPipelineHydraulicsEngine.ts`, `texasNuclearSmrAndHydrogenEngine.ts`, `GasPipelineAndNuclearH2Lab.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): 254-county explorer + `GasPipelineAndNuclearH2Lab` (Weymouth `90.75 Bcf` + Xe-100/45V H2) |
| **LMP/RTC+B, BESS Co-Opt, E-LNG/Crypto, AI PQ, Supply Chain & Seams** | `LmpMarketAndRtcView.tsx`, `texasBessArbitrageAndAncillaryEngine.ts`, `BessRtcRevenueAndSocLab.tsx`, `texasLngAndCryptoCurtailmentDispatchEngine.ts`, `SeamsAndDispatchableView.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): `BessRtcRevenueAndSocLab` + `/api/analytics/{curtailment,gas-water,queue-tef,transmission-gtc}` |
| **DLR/Sag, Weather, Swarm Ops, 2026–2035 Horizons, Swing, LPT & Duck Curve** | `ConductorThermalAndSagLab.tsx`, `WildfireHailHurricaneLab.tsx`, `texasExtremeWeatherHazardDerateEngine.ts`, `HorizonBenchmarkMatrixView.tsx`, `ExecutiveStressAuditCard.tsx`, `SubHourlyFrequencyLab.tsx`, `TransformerAssetHealthLab.tsx`, `SeasonalDispatchAndDuckCurveLab.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): `ModuleErrorBoundary` + all 20 ResilienceLab tabs + 5-band Extreme Weather Hazard engine |
| **Value Chain, Org Chart, Tech Stack & KML Export Hub** | `texasOrgOsintCatalog.ts`, `TexasOrgAndOsintView.tsx`, `texasTechCatalog.ts`, `TexasTechExplorer.tsx`, `CorpusExportAndKmlHub.tsx`, `/api/geo/layer/:layerName` | [x] Completed | Synced through Waves 33–34 (`5/5` tests) + Phase I `Exports, KML & API Hub` live in `CorpusAndSchema.tsx` |
| **Google 3D Tiles, Taxonomy Studio & Imagery/KML Audit** | `GoogleMaps3DTwin.tsx`, `TexasAssetTaxonomyStudio.tsx`, `FacilityImageryView.tsx`, `/api/config`, `/api/analytics/imagery`, `tx-layered-kml-exporter.ts` | [x] Completed | Live on `:3040`: `/api/analytics/{imagery,kml-manifest,lfl-concentration}` + 5 KML layers (`5,611` placemarks) |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (Phase J live on `:3040` as `1001:1001`; DB & 23-stage analytics live-updated to Waves 35–37 `140/140` branches)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/` (`index-DbtatPCk.js`), `/api/snapshot` (200, 21,384 entities, 140/144 branches, 12/12 domains 100%), `/api/analytics/bundle` (`108.6 KB`, no raw `API_KEY_INVALID`), `/api/config` (`googleMapsEnabled: false, serverProxyMapsEnabled: true, eiaEnabled: true`), `/api/backups` (200, 5 `.json.gz` backups); `0` `[dt-texas-http]` errors
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`Waves 3–37 + USPVDB + HIFLD + EIA-860 + OSM + Topology/County Enrichments` ingested, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (`gzip` level 9, 5-backup retention; `data/backups/` & `data/geo/` gitignored to keep repo light)
- **Git / PR Status:** Direct push to `origin/main` blocked by sandbox policy (`HTTP 403` on `main`); feature branch `autonomous/phase-b-waves` pushed cleanly with PR #1 (`https://github.com/Planet9V/dt-texas/pull/1`).

### Backup Log

| Timestamp (UTC) | Backup File | Compressed / Raw | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 08:17:33 | `data/backups/texas_grid_backup_20261218_081733.json.gz` | 1,265.8 KB / 15,303.2 KB | 21,384 (10 tables) | 0 | 5 / 5 |
| 2026-12-18 08:06:31 | `data/backups/texas_grid_backup_20261218_080631.json.gz` | 1,258.4 KB / 15,276.8 KB | 21,355 (10 tables) | 0 | 4 / 5 |
| 2026-12-18 08:02:31 | `data/backups/texas_grid_backup_20261218_080231.json.gz` | 1,255.9 KB / 15,268.4 KB | 21,345 (10 tables) | 0 | 3 / 5 |
| 2026-12-18 04:37:37 | `data/backups/texas_grid_backup_20261218_043737.json.gz` | 1,252.9 KB / 15,257.6 KB | 21,333 (10 tables) | 0 | 2 / 5 |
| 2026-12-18 04:26:40 | `data/backups/texas_grid_backup_20261218_042640.json.gz` | 1,249.4 KB / 15,245.0 KB | 21,319 (10 tables) | 0 | 1 / 5 |
