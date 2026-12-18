# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T04:35:00Z  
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
| **H2–H5** | 16-Stage Analytics Pipeline (`refresh-all-analytics.ts`, `7.42s`) + 5-Layer KML (`5,611` placemarks) + PyPSA/MATPOWER + Seams, Reserve, TDSP/AMI, QA, LFL Saturation (`50.9 GW`) & Curtailment/BESS (`115.3 vs 20.6 GW`) Audits | `@data-ingestor` + `@verifier-pm` | [x] Completed (`24/24` Collector Tests Pass) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (Synced through Waves 30–31 · `5/5` tests) + Waves 3–31 (**116/116 Branches · 12/12 domains 100% healthy**, `31,001` words, `83` hostnames) | `@osint-researcher` + `@verifier-pm` | [x] Waves 3–31 + Catalogs Synced (`116/116`) |
| **H3–H6** | Full Simulation Suite (26 Suites): FTA, Replay, PyPSA/MATPOWER, DC Flow (`B·θ=P`), BESS RTC+B, Weymouth Gas Hydraulics (`90.75 Bcf`), Nuclear/Xe-100/H2 (`5.46 GW`), LOLP/ELCC/4CP/N-1, Gas-Water, DER/VPP, LMP, AI PQ, Black-Start, Supply Chain, DLR, Weather, Horizons, Swing, LPT & Duck Curve | `@platform-fault-sim` | [x] Completed (`69/69` Engine Tests Pass) |
| **H6–H12** | Phase B–I + Hardening Live on `:3040` (`index-BaY4-4Sb.js`): `ModuleErrorBoundary`, `CorpusExportAndKmlHub`, `DcPowerFlowAndN1Lab`, `res.json` routes, `/api/analytics/lfl-concentration`, `/api/geo/layer/:layerName`, `manualChunks` + `React.lazy` | `@platform-ui-3d` + `@verifier-pm` | [x] Completed & Live on `:3040` (`98/98` Tests!) |
| **H12+** | Phase J (`BessRtcRevenueAndSocLab.tsx`) + Permian 765 kV SCR/SynCon Engine + Gas-Water Basin Audit | All + `@verifier-pm` | [ ] In Progress (Phase J) |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `116 / 116` (`100.0%` across Waves 1–31 · **12 / 12 Texas Domains at 100% Healthy!**)
- **Total Corpus Words:** `31,001`
- **Canonical Entities:** `21,319` across `10` tables (`6,215` substations, `1,716` generation plants, `5,033` corridors, `38` AI/data center campuses, `48` cascade arcs)
- **Verified Provenance Sources:** `134` (`127` unique URLs across `83` distinct hostnames)
- **Live Open Data Streams:** `6 / 9` connected (`EIA_API_KEY` wired in Docker `eiaEnabled: true`; `api.eia.gov` returned `HTTP 403 API_KEY_INVALID`)
- **Open-Source Totality:** `80%` Public / `20%` CEII Proprietary Boundary
- **Graph, Curtailment, KML & Sim Exports:** `1,340` dedup clusters; `960` operators; `1,733` gen proximity; `5,002` >=138 kV hosting ranks; `50,913 MW` LFL across `44` TX counties (`tx_lfl_concentration.json`); `115.3 GW` Wind+Solar vs `20.6 GW` BESS (`34,978 GWh/yr` est. curtailment, `tx_curtailment_and_bess_audit.json`); `87.3 KB` bundle; `93.35%` backbone; `7,956` imagery parity + 5 KML layers (`5,611` placemarks); `5,606 MW` async ties; `137.6 GW` Firm vs `135.9 GW` IBR; `99.43%` AMI; All-TX PyPSA + MATPOWER (`data/sim/`, `2.2 MB`)
- **Broken Foreign Keys:** `0` · **Test Suite:** `98 / 98` tests passing (`69/69` simulation engines + `24/24` collectors + `5/5` catalogs)

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 7,956 | 6,215 subs across 254/254 TX counties (incl. Childress Stargate, Ajo SSR, LRGV Chalybe 345 kV), 1,716 gen plants, DC ties, gas hubs |
| `imagery_and_views` | 7,956 | Bound 1:1 to `fixed_assets` (`100%` valid Google Earth/Maps/Street View URLs across 8 zones & 254 counties) |
| `transmission_corridors` | 5,033 | CREZ 345 kV, 765 kV STEP, HIFLD 69/138/345 kV lines (5,032/5,033 topology-linked), gas trunklines |
| `provenance_sources` | 134 | 83 distinct hostnames: ERCOT, EIA, NRC 26-083/DOE, PUCT, Potomac IMM, Modo, Crusoe/TPPF, ESIG, USGS, HIFLD, OSM, RRC |
| `der_and_loads` | 99 | 38 AI/Hyperscale campuses, Base Power 500+ MWh/205.5 MW ADER VPP (CoServ 100 MW/GVEC/AE), Formosa Point Comfort petrochem, DSM DER, V2G, salt caverns |
| `org_and_osint_entities` | 73 | ERCOT, PUCT, RRC, TDSPs, REPs, Co-ops, 14 OT vendors, 11 Sim Engines, Long Mott Energy/Dow, Base Power 20 GWh, Crusoe/Lancium, Gencos |
| `infra_constraints` | 48 | TxEF CBGs (`$120k/$80k/MW`), LRGV 345 kV & ICCP RTU migration, Ajo 24 Hz PoW, NOGRR 245 RTDS MQT, Master NPRR matrix, GFM UNIFI V3 / PRC-029-2 |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint, AEP TX, TNMP, Austin Energy, CPS Energy, PEC (`99.43%` AMI across 10.03M meters) |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 13 / 4 | 3,561 | 261 | 13 | 100% | HEALTHY |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 8 / 4 | 2,339 | 781 | 11 | 100% | HEALTHY |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 9 / 4 | 1,862 | 2,459 | 9 | 100% | HEALTHY |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 16 / 4 | 4,926 | 17,460 | 18 | 100% | HEALTHY |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 10 / 4 | 2,068 | 32 | 12 | 100% | HEALTHY |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 13 / 4 | 3,480 | 30 | 16 | 100% | HEALTHY |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 7 / 4 | 1,896 | 53 | 9 | 100% | HEALTHY |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 14 / 4 | 3,401 | 28 | 15 | 100% | HEALTHY |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 6 / 4 | 1,993 | 13 | 5 | 100% | HEALTHY |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 7 / 4 | 1,812 | 19 | 10 | 100% | HEALTHY |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 7 / 4 | 1,999 | 18 | 7 | 100% | HEALTHY |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 6 / 4 | 1,664 | 31 | 9 | 100% | HEALTHY |

### Wave Schedule (Waves 1–31)

| Wave | Focus | Branches | Words | Entities | Citations | Status |
|---:|---|---:|---:|---:|---:|---|
| 1–12 | Core Statewide Foundation, Bulk Collectors, OSINT & QA Certification (`b1_1`–`b12_2`) | 40 / 40 | 13,404 | 21,056 | 57 | Completed (`40/40`) |
| 13–21 | Deep Texas Grid Expansions: LNG/H2, RTC+B, LPT, AI/Fabs, SMR, Seams, SB 6, CDR, LTE, CCNs, Ports (`C13.*`–`C21.*`) | 36 / 36 | 9,189 | 79 | 36 | Completed (`76/76`) |
| 22–26 | HyVelocity H2, AI Atlas, OT/Sim Vendors, Uranium ISR, Composite Poles, Urban Vaults, Bethel CAES (`C22.*`–`C26.*`) | 20 / 20 | 3,162 | 78 | 21 | Completed (`96/96` · **12/12 Domains 100%**) |
| 27–29 | V2G School Buses, Salt Caverns, 24/7 CFE, Master NPRR Matrix, NRG 1 GW DR, DFW, LCRA Dams, LP&L/GSEC (`C27.*`–`C29.*`) | 12 / 12 | 1,732 | 17 | 12 | Completed (`108/108`) |
| 30 | Abilene/Childress 1 GW Stargate + SB 6, Google Solar DSM, Ajo 24 Hz PoW SSR, NOGRR245 RTDS/OPAL-RT HIL (`C30.*`) | 4 / 4 | 1,792 | 10 | 4 | Completed (`112/112`) |
| 31 | Dow Long Mott Xe-100 HTGR + TxEF, Base Power 500+ MWh ADER VPP, LRGV 345 kV/ICCP, Gulf Process Heat (`C31.*`) | 4 / 4 | 1,722 | 8 | 4 | Completed (`116/116`) |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA), DC Flow & Historical Replay** | `texasFaultTreeEngine.ts`, `FaultTreeAndReplayLab.tsx`, `SimulationExportAndCascadeView.tsx`, `texasPowerFlowDcSolver.ts`, `DcPowerFlowAndN1Lab.tsx` | [x] Completed | Phase I live (`index-BaY4-4Sb.js`): FTA, 5 replays, 6 Capex ROIs, PyPSA/MATPOWER + `DcPowerFlowAndN1Lab` (`B·θ=P`, LODF/PTDF) |
| **LOLP / ELCC / 4CP & N-1 Scorer** | `texasGridReliabilityMetrics.ts`, `ReliabilityMetricsAndN1View.tsx` | [x] Completed | Wired in `ResilienceLab`: NERC 0.1 LOLE, seasonal ELCC, Jun–Sep 4CP simulator, `<50ms` O(N+E) N-1/N-2 leaderboard |
| **254-County Explorer, Gas-Water & DER/VPP** | `TexasCountyExplorer.tsx`, `GasWaterNexusView.tsx`, `DerVppSmartMeterView.tsx`, `texasGasPipelineHydraulicsEngine.ts` | [x] Completed | Live on `:3040`: 254-county table, Weymouth gas hydraulics (`90.75 Bcf` caverns), 96-interval SMT duck curve |
| **LMP/RTC+B, BESS Co-Opt, Nuclear/H2, AI PQ, Black-Start, Supply Chain & Seams** | `LmpMarketAndRtcView.tsx`, `texasBessArbitrageAndAncillaryEngine.ts`, `texasNuclearSmrAndHydrogenEngine.ts`, `DataCenterAndLoadQueueLab.tsx`, `BlackStartAndProtectionView.tsx`, `SupplyChainAndQueueLab.tsx`, `SeamsAndDispatchableView.tsx` | [x] Completed | Phase I live (`index-BaY4-4Sb.js`): `/api/analytics/reserve` + calibrated fallback, BESS RTC+B + Nuclear/Xe-100/H2 engines |
| **DLR/Sag, Weather, Swarm Ops, 2026–2035 Horizons, Swing, LPT & Duck Curve** | `ConductorThermalAndSagLab.tsx`, `WildfireHailHurricaneLab.tsx`, `SwarmAndWaveOpsCenter.tsx`, `HorizonBenchmarkMatrixView.tsx`, `ExecutiveStressAuditCard.tsx`, `SubHourlyFrequencyLab.tsx`, `TransformerAssetHealthLab.tsx`, `SeasonalDispatchAndDuckCurveLab.tsx` | [x] Completed | Phase I live (`index-BaY4-4Sb.js`): `ModuleErrorBoundary` + all ResilienceLab tabs organized into 4 clean groups + `.md`/`.json` Stress Audit |
| **Value Chain, Org Chart, Tech Stack & KML Export Hub** | `texasOrgOsintCatalog.ts`, `TexasOrgAndOsintView.tsx`, `texasTechCatalog.ts`, `TexasTechExplorer.tsx`, `CorpusExportAndKmlHub.tsx`, `/api/geo/layer/:layerName` | [x] Completed | Synced through Waves 30–31 (`5/5` tests) + Phase I `Exports, KML & API Hub` live in `CorpusAndSchema.tsx` |
| **Google 3D Tiles, Taxonomy Studio & Imagery/KML Audit** | `GoogleMaps3DTwin.tsx`, `TexasAssetTaxonomyStudio.tsx`, `FacilityImageryView.tsx`, `/api/config`, `/api/analytics/imagery`, `tx-layered-kml-exporter.ts` | [x] Completed | Phase I live (`index-BaY4-4Sb.js`): `/api/analytics/{imagery,kml-manifest,lfl-concentration}` + 5 KML layers (`5,611` placemarks) |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (Phase I + Hardening + Waves 30–31 rebuilt offline via `Dockerfile.local` / `npm run docker:local-rebuild`; running as `1001:1001` matching host UID for mutual SQLite WAL & `imagery_cache` RW)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/` (`index-BaY4-4Sb.js`), `/api/snapshot` (200, 21,319 entities, 116/116 branches, 12/12 domains 100%), `/api/config` (`googleMapsEnabled: false, serverProxyMapsEnabled: true, eiaEnabled: true`), `/api/analytics/{imagery,seams,reserve,tdsp,quality,kml-manifest,lfl-concentration,summary,network,dedup,graph,bundle}`, `/api/geo/layer/layer_01_nuclear_thermal_gas` (200 KML), `/api/imagery` (200), `/api/backups` (200, 5 `.json.gz` backups)
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`Waves 3–31 + USPVDB + HIFLD + EIA-860 + OSM + Topology/County Enrichments` ingested, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (`gzip` level 9, 5-backup retention; `data/backups/` & `data/geo/` gitignored to keep repo light)
- **Git / PR Status:** Direct push to `origin/main` blocked by sandbox policy (`HTTP 403` on `main`); feature branch `autonomous/phase-b-waves` pushed cleanly with PR #1 (`https://github.com/Planet9V/dt-texas/pull/1`).

### Backup Log

| Timestamp (UTC) | Backup File | Compressed / Raw | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 04:26:40 | `data/backups/texas_grid_backup_20261218_042640.json.gz` | 1,249.4 KB / 15,245.0 KB | 21,319 (10 tables) | 0 | 5 / 5 |
| 2026-12-18 04:23:58 | `data/backups/texas_grid_backup_20261218_042358.json.gz` | 1,246.4 KB / 15,234.2 KB | 21,307 (10 tables) | 0 | 4 / 5 |
| 2026-12-18 04:13:25 | `data/backups/texas_grid_backup_20261218_041325.json.gz` | 1,242.9 KB / 15,221.9 KB | 21,293 (10 tables) | 0 | 3 / 5 |
| 2026-12-18 04:12:42 | `data/backups/texas_grid_backup_20261218_041242.json.gz` | 1,240.5 KB / 15,211.4 KB | 21,282 (10 tables) | 0 | 2 / 5 |
| 2026-12-18 04:11:14 | `data/backups/texas_grid_backup_20261218_041114.json.gz` | 1,238.2 KB / 15,203.3 KB | 21,273 (10 tables) | 0 | 1 / 5 |
