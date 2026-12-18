# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T08:09:30Z  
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
| **H2–H5** | 20-Stage Analytics Pipeline (`refresh-all-analytics.ts`, `7.80s`) + 5-Layer KML (`5,611` placemarks) + PyPSA/MATPOWER + Seams, Reserve, TDSP/AMI, QA, LFL Saturation (`50.9 GW`), Curtailment, Gas-Water, Queue/TxEF, GTC & EIA-930 4-BA Seam Audits | `@data-ingestor` + `@verifier-pm` | [x] Completed (`28/28` Collector Tests Pass) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (Synced through Waves 33–34 · `5/5` tests) + Waves 3–34 (**128/128 Branches · 12/12 domains 100% healthy**, `36,336` words) | `@osint-researcher` + `@verifier-pm` | [x] Waves 3–34 + Catalogs Synced (`128/128`) |
| **H3–H6** | Full Simulation Suite (30 Suites): FTA, Replay, PyPSA/MATPOWER, DC Flow (`B·θ=P`), BESS RTC+B, Weymouth Gas (`90.75 Bcf`), Nuclear/Xe-100/H2 (`5.46 GW`), Permian 765 kV SCR/SynCon, 5-Island Black-Start, DAC/Industrial Flex, TDSP Feeder/AMI Hosting & HELICS T&D Bridge | `@platform-fault-sim` | [x] Completed (`82/82` Engine Tests Pass) |
| **H6–H12** | Phase B–J Live on `:3040` (`index-DbtatPCk.js`): `BessRtcRevenueAndSocLab`, `GasPipelineAndNuclearH2Lab`, `Permian765KvAndBlackStartLab`, `/api/analytics/{curtailment,gas-water,queue-tef,transmission-gtc}`, `ModuleErrorBoundary`, `manualChunks` + `React.lazy` | `@platform-ui-3d` + `@verifier-pm` | [x] Completed & Live on `:3040` (`115/115` Tests!) |
| **H12+** | Phase K (`DacAndIndustrialFlexLab.tsx`, `DistributionFeederAndAmiLab.tsx`, `TexasGtcLflAndQueueAnalyticsView.tsx`) + Wave 35 (`SMT`, `Freeport LNG`, `FFSS/Oncor`, `CIP-014-4`) | All + `@verifier-pm` | [ ] In Progress (Phase K, Wave 35) |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `128 / 128` (`100.0%` across Waves 1–34 · **12 / 12 Texas Domains at 100% Healthy!**)
- **Total Corpus Words:** `36,336`
- **Canonical Entities:** `21,355` across `10` tables (`6,217` substations, `1,716` generation plants, `5,033` corridors, `39` AI/data center & mega-load campuses, `56` cascade arcs)
- **Verified Provenance Sources:** `146` (`137` unique URLs across `90+` distinct hostnames)
- **Live Open Data Streams:** `6 / 9` connected (`EIA_API_KEY` wired in Docker `eiaEnabled: true`; `api.eia.gov` returned `HTTP 403 API_KEY_INVALID`)
- **Open-Source Totality:** `80%` Public / `20%` CEII Proprietary Boundary
- **Graph, Curtailment, KML & Sim Exports:** `20/20` analytics stages (`87.3 KB` bundle); `50,913 MW` LFL (`tx_lfl_concentration.json`); `115.3 GW` Wind+Solar vs `20.6 GW` BESS (`tx_curtailment_and_bess_audit.json`); `166.5 GW` across `8` TX basins (`tx_gas_water_nexus_audit.json`); `$507.7M` TxEF CBG + `$1.95B` SB 6 + `176.1 GVA` LPT backlog (`tx_queue_and_tef_audit.json`); `7` GTCs + `732` radial spurs (`tx_transmission_gtc_audit.json`); `4`-BA EIA-930/BAT seam audit (`tx_seam_reconciliation_audit.json`); `7,959` imagery parity + 5 KML layers (`5,611` placemarks); All-TX PyPSA + MATPOWER (`data/sim/`, `2.2 MB`)
- **Broken Foreign Keys:** `0` · **Test Suite:** `115 / 115` tests passing (`82/82` simulation engines + `28/28` collectors + `5/5` catalogs)

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 7,959 | 6,217 subs across 254/254 TX counties (incl. Goldsmith Stratos 345 kV & Permian 765 kV STEP), 1,716 gen plants, DC ties, gas hubs |
| `imagery_and_views` | 7,959 | Bound 1:1 to `fixed_assets` (`100%` valid Google Earth/Maps/Street View URLs across 8 zones & 254 counties) |
| `transmission_corridors` | 5,033 | CREZ 345 kV, 765 kV STEP (`25RPG025` 1,109-mi/$9.384B loop), HIFLD 69/138/345 kV lines (5,032/5,033 topology-linked), gas trunklines |
| `provenance_sources` | 146 | 90+ distinct hostnames: ERCOT, EIA-930, TxGIO StratMap/TNRIS, TAMU Synthetic Grid, 1PointFive, TDWorld, NRC, DOE, PUCT, TxDOT, USGS, HIFLD, OSM |
| `der_and_loads` | 102 | 39 AI/mega-load campuses (incl. CenterPoint 12.2 GW, Dallas Robotaxis, Stratos Phase 2 500 kt/yr DAC), Base Power VPP, petrochem CHP, V2G, salt caverns |
| `org_and_osint_entities` | 80 | ERCOT, PUCT, RRC, TDSPs, Potomac IMM, 1PointFive/BlackRock, TxGIO/TNRIS, TAMU Grid Repo, Nextracker/Array, LCP MRA, Fervo/Sage, Long Mott/Dow, Base Power |
| `infra_constraints` | 56 | RTC+B ASDCs/FFSS, GHRI 35k poles, 16 TAC §25.55 DoWP, NOGRR 245 repowering/60° hail stow, StratMap CEII fusion, EIA-930 BAT break, Permian 765 kV, Braunig RMR |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint (`12.2 GW` committed surge + GHRI 2026), AEP TX, TNMP, Austin Energy, CPS Energy, PEC (`99.43%` AMI across 10.03M meters) |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 14 / 4 | 4,039 | 263 | 14 | 100% | HEALTHY |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 9 / 4 | 2,773 | 782 | 12 | 100% | HEALTHY |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 10 / 4 | 2,350 | 2,461 | 10 | 100% | HEALTHY |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 17 / 4 | 5,349 | 17,463 | 19 | 100% | HEALTHY |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 12 / 4 | 2,944 | 35 | 14 | 100% | HEALTHY |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 13 / 4 | 3,480 | 30 | 16 | 100% | HEALTHY |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 7 / 4 | 1,896 | 53 | 9 | 100% | HEALTHY |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 15 / 4 | 3,856 | 32 | 16 | 100% | HEALTHY |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 7 / 4 | 2,428 | 15 | 6 | 100% | HEALTHY |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 8 / 4 | 2,245 | 20 | 11 | 100% | HEALTHY |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 9 / 4 | 2,893 | 23 | 9 | 100% | HEALTHY |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 7 / 4 | 2,083 | 32 | 10 | 100% | HEALTHY |

### Wave Schedule (Waves 1–34)

| Wave | Focus | Branches | Words | Entities | Citations | Status |
|---:|---|---:|---:|---:|---:|---|
| 1–12 | Core Statewide Foundation, Bulk Collectors, OSINT & QA Certification (`b1_1`–`b12_2`) | 40 / 40 | 13,404 | 21,056 | 57 | Completed (`40/40`) |
| 13–21 | Deep Texas Grid Expansions: LNG/H2, RTC+B, LPT, AI/Fabs, SMR, Seams, SB 6, CDR, LTE, CCNs, Ports (`C13.*`–`C21.*`) | 36 / 36 | 9,189 | 79 | 36 | Completed (`76/76`) |
| 22–26 | HyVelocity H2, AI Atlas, OT/Sim Vendors, Uranium ISR, Composite Poles, Urban Vaults, Bethel CAES (`C22.*`–`C26.*`) | 20 / 20 | 3,162 | 78 | 21 | Completed (`96/96` · **12/12 Domains 100%**) |
| 27–31 | V2G, Salt Caverns, CFE, Master NPRR, DFW, LCRA, Stargate 1 GW, Ajo PoW, Dow Xe-100 HTGR, Base Power VPP, LRGV (`C27.*`–`C31.*`) | 20 / 20 | 5,246 | 35 | 20 | Completed (`116/116`) |
| 32 | Permian 765 kV STEP Eastern Backbone, Braunig RMR/LCP 450 MW MRA, Sage/Fervo EGS, Dallas Robotaxis/Houston 12.2 GW (`C32.*`) | 4 / 4 | 1,748 | 10 | 4 | Completed (`120/120`) |
| 33 | RTC+B post-go-live/IMM SoM, CenterPoint GHRI 35k poles, 1PointFive Stratos DAC, 16 TAC §25.55 Winter DoWP (`C33.*`; two dossiers flagged [INFERRED]) | 4 / 4 | 1,812 | 8 | 4 | Completed (`124/124`) |
| 34 | Wind Repowering/60° Hail-Stow Trackers, TxGIO StratMap LiDAR/6-in Fusion, EIA-930 BAT Seam Recon, HELICS/TAMU Texas7k (`C34.*`) | 4 / 4 | 1,775 | 6 | 4 | Completed (`128/128`) |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA), DC Flow, 765 kV & Black-Start** | `texasFaultTreeEngine.ts`, `texasPowerFlowDcSolver.ts`, `DcPowerFlowAndN1Lab.tsx`, `texasPermian765KvStabilityAndSyncCondenserEngine.ts`, `texasBlackStartRestorationSequenceEngine.ts`, `Permian765KvAndBlackStartLab.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): FTA, DC `B·θ=P`, 765 kV STEP SCR/SynCon + 5-island Black-Start (`Permian765KvAndBlackStartLab`) |
| **LOLP / ELCC / 4CP, N-1 Scorer & Distribution Hosting** | `texasGridReliabilityMetrics.ts`, `ReliabilityMetricsAndN1View.tsx`, `texasDistributionFeederAndAmiHostingEngine.ts`, `texasHelicsTdCoSimulationBridgeEngine.ts` | [x] Completed | Wired in `ResilienceLab` + TDSP Feeder/AMI Hosting & HELICS T&D Co-Sim engines ready for Phase K |
| **254-County Explorer, Gas Hydraulics, Nuclear/H2 & DER/VPP** | `TexasCountyExplorer.tsx`, `GasWaterNexusView.tsx`, `DerVppSmartMeterView.tsx`, `texasGasPipelineHydraulicsEngine.ts`, `texasNuclearSmrAndHydrogenEngine.ts`, `GasPipelineAndNuclearH2Lab.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): 254-county explorer + `GasPipelineAndNuclearH2Lab` (Weymouth `90.75 Bcf` + Xe-100/45V H2) |
| **LMP/RTC+B, BESS Co-Opt, AI PQ, Supply Chain & Seams** | `LmpMarketAndRtcView.tsx`, `texasBessArbitrageAndAncillaryEngine.ts`, `BessRtcRevenueAndSocLab.tsx`, `DataCenterAndLoadQueueLab.tsx`, `SupplyChainAndQueueLab.tsx`, `SeamsAndDispatchableView.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): `BessRtcRevenueAndSocLab` (1h–8h RTC+B co-opt) + `/api/analytics/{curtailment,gas-water,queue-tef,transmission-gtc}` |
| **DLR/Sag, Weather, Swarm Ops, 2026–2035 Horizons, Swing, LPT & Duck Curve** | `ConductorThermalAndSagLab.tsx`, `WildfireHailHurricaneLab.tsx`, `SwarmAndWaveOpsCenter.tsx`, `HorizonBenchmarkMatrixView.tsx`, `ExecutiveStressAuditCard.tsx`, `SubHourlyFrequencyLab.tsx`, `TransformerAssetHealthLab.tsx`, `SeasonalDispatchAndDuckCurveLab.tsx` | [x] Completed | Phase J live (`index-DbtatPCk.js`): `ModuleErrorBoundary` + all 20 ResilienceLab tabs in 4 clean groups + `.md`/`.json` Stress Audit |
| **Value Chain, Org Chart, Tech Stack & KML Export Hub** | `texasOrgOsintCatalog.ts`, `TexasOrgAndOsintView.tsx`, `texasTechCatalog.ts`, `TexasTechExplorer.tsx`, `CorpusExportAndKmlHub.tsx`, `/api/geo/layer/:layerName` | [x] Completed | Synced through Waves 33–34 (`5/5` tests) + Phase I `Exports, KML & API Hub` live in `CorpusAndSchema.tsx` |
| **Google 3D Tiles, Taxonomy Studio & Imagery/KML Audit** | `GoogleMaps3DTwin.tsx`, `TexasAssetTaxonomyStudio.tsx`, `FacilityImageryView.tsx`, `/api/config`, `/api/analytics/imagery`, `tx-layered-kml-exporter.ts` | [x] Completed | Live on `:3040`: `/api/analytics/{imagery,kml-manifest,lfl-concentration}` + 5 KML layers (`5,611` placemarks) |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (Phase J + Waves 33–34 + 20-Stage Analytics rebuilt offline via `Dockerfile.local` / `npm run docker:local-rebuild`; running as `1001:1001` matching host UID for mutual SQLite WAL & `imagery_cache` RW)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/` (`index-DbtatPCk.js`), `/api/snapshot` (200, 21,355 entities, 128/128 branches, 12/12 domains 100%), `/api/config` (`googleMapsEnabled: false, serverProxyMapsEnabled: true, eiaEnabled: true`), `/api/analytics/{curtailment,gas-water,queue-tef,transmission-gtc,imagery,seams,reserve,tdsp,quality,kml-manifest,lfl-concentration,summary,network,dedup,graph,bundle}`, `/api/geo/layer/layer_01_nuclear_thermal_gas` (200 KML), `/api/imagery` (200), `/api/backups` (200, 5 `.json.gz` backups)
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`Waves 3–34 + USPVDB + HIFLD + EIA-860 + OSM + Topology/County Enrichments` ingested, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (`gzip` level 9, 5-backup retention; `data/backups/` & `data/geo/` gitignored to keep repo light)
- **Git / PR Status:** Direct push to `origin/main` blocked by sandbox policy (`HTTP 403` on `main`); feature branch `autonomous/phase-b-waves` pushed cleanly with PR #1 (`https://github.com/Planet9V/dt-texas/pull/1`).

### Backup Log

| Timestamp (UTC) | Backup File | Compressed / Raw | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 08:06:31 | `data/backups/texas_grid_backup_20261218_080631.json.gz` | 1,258.4 KB / 15,276.8 KB | 21,355 (10 tables) | 0 | 5 / 5 |
| 2026-12-18 08:02:31 | `data/backups/texas_grid_backup_20261218_080231.json.gz` | 1,255.9 KB / 15,268.4 KB | 21,345 (10 tables) | 0 | 4 / 5 |
| 2026-12-18 04:37:37 | `data/backups/texas_grid_backup_20261218_043737.json.gz` | 1,252.9 KB / 15,257.6 KB | 21,333 (10 tables) | 0 | 3 / 5 |
| 2026-12-18 04:26:40 | `data/backups/texas_grid_backup_20261218_042640.json.gz` | 1,249.4 KB / 15,245.0 KB | 21,319 (10 tables) | 0 | 2 / 5 |
| 2026-12-18 04:23:58 | `data/backups/texas_grid_backup_20261218_042358.json.gz` | 1,246.4 KB / 15,234.2 KB | 21,307 (10 tables) | 0 | 1 / 5 |
