# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T04:25:15Z  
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
| **H2–H5** | 14-Stage Analytics Pipeline (`refresh-all-analytics.ts`) + 5-Layer KML (`5,601` placemarks) + PyPSA/MATPOWER CLI + Seams, Reserve, TDSP/AMI, QA & 254-County LFL Saturation (`49.5 GW`) Audits | `@data-ingestor` + `@verifier-pm` | [x] Completed (`23/23` Collector Tests Pass) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (`texasCatalogs.test.ts` `5/5`) + Waves 3–30 (**112/112 Branches · 12/12 domains 100% healthy**, `29,279` words) | `@osint-researcher` + `@verifier-pm` | [x] Waves 3–30 Completed (`112/112`) |
| **H3–H6** | Full Simulation Suite (24 Suites): FTA, Replay, PyPSA/MATPOWER, DC Power Flow (`B·θ=P`), BESS RTC+B Co-Opt, LOLP/ELCC/4CP/N-1, Gas-Water, DER/VPP, LMP, AI PQ, Black-Start, Supply Chain, DLR, Weather, Horizons, Swing, LPT & Duck Curve | `@platform-fault-sim` | [x] Completed (`65/65` Engine Tests Pass) |
| **H6–H12** | Phase B–H Live on `:3040` (`index-8mvUtzke.js`); Phase I (`CorpusExportAndKmlHub.tsx`, `DcPowerFlowAndN1Lab.tsx`, `/api/geo/layer/:layerName`, `/api/analytics/kml-manifest`) built & pushed (`docker:local-rebuild` queued after browser verification) | `@platform-ui-3d` + `@verifier-pm` | [x] Code & Build Ready (`93/93` Tests) |
| **H12+** | Offline Docker Rebuild for Phase I (`:3040` browser check clearance) + Wave 31 (`Dow Seadrift Xe-100 HTGR`, `Base Power VPP`, `LRGV/ICCP`, `Gulf Heat`) | All + `@verifier-pm` | [ ] Pending `:3040` Clearance & Wave 31 |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `112 / 112` (`100.0%` across Waves 1–30 · **12 / 12 Texas Domains at 100% Healthy!**)
- **Total Corpus Words:** `29,279`
- **Canonical Entities:** `21,307` across `10` tables (`6,214` substations, `1,716` generation plants, `5,033` corridors, `38` AI/data center campuses, `46` cascade arcs)
- **Verified Provenance Sources:** `130` (`123` unique URLs across `80+` distinct hostnames)
- **Live Open Data Streams:** `6 / 9` connected (`EIA_API_KEY` wired in Docker `eiaEnabled: true`; `api.eia.gov` returned `HTTP 403 API_KEY_INVALID`)
- **Open-Source Totality:** `81%` Public / `19%` CEII Proprietary Boundary
- **Graph, LFL, KML & Sim Exports:** `1,339` dedup clusters (`tx_entity_resolution.json`); `960` operators (`tx_operator_portfolios.json`); `1,733` gen proximity (`tx_generation_proximity.json`); `4,999` >=138 kV hosting ranks (`tx_substation_lfl_hosting.json`); `49,493 MW` LFL across `43` TX counties w/ `11 CRITICAL` hotspots & `112` saturation corridors (`tx_lfl_concentration.json`); `87.2 KB` bundle (`tx_corpus_analytics_bundle.json`); `93.35%` backbone (`tx_graph_audit.json`); `7,953+` imagery/KML parity + 5 KML layers (`5,601` placemarks); `5,606 MW` async ties & seams; `137.6 GW` Firm vs `135.9 GW` IBR; `99.43%` AMI; All-TX PyPSA + MATPOWER (`data/sim/`, `2.2 MB`)
- **Broken Foreign Keys:** `0` · **Test Suite:** `93 / 93` tests passing (`65/65` simulation engines + `23/23` collectors + `5/5` catalogs)

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 7,955 | 6,214 subs across 254/254 TX counties (incl. Childress 345 kV Stargate & Ajo 345 kV SSR), 1,716 gen plants, DC ties, gas hubs |
| `imagery_and_views` | 7,955 | Bound 1:1 to `fixed_assets` (`100%` valid Google Earth/Maps/Street View URLs across 8 zones & 254 counties) |
| `transmission_corridors` | 5,033 | CREZ 345 kV, 765 kV STEP, HIFLD 69/138/345 kV lines (5,032/5,033 topology-linked), gas trunklines |
| `provenance_sources` | 130 | 80+ distinct hostnames: ERCOT, EIA, Potomac IMM, Modo, Crusoe/TPPF, DRSP-Net, ESIG/Keentel, USGS, HIFLD, OSM, PUCT, RRC, NRC |
| `der_and_loads` | 97 | 38 AI/Hyperscale campuses (incl. Crusoe/Lancium Childress 1 GW, Abilene 2.1 GW), Google Solar DSM DER, V2G, salt caverns, H2/VPPs |
| `org_and_osint_entities` | 71 | ERCOT (incl. EMT HIL MQT), PUCT, RRC, TDSPs, REPs, Co-ops, 14 OT vendors, 11 Sim Engines, Crusoe/Lancium, Gencos |
| `infra_constraints` | 46 | Ajo 24 Hz PoW/SSR, NOGRR 245 / IEEE 2800 RTDS MQT, DFW pockets, Master NPRR/NOGRR matrix, TCRF/4CP, GFM UNIFI V3 / PRC-029-2 |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint, AEP TX, TNMP, Austin Energy, CPS Energy, PEC (`99.43%` AMI across 10.03M meters) |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 13 / 4 | 3,561 | 261 | 13 | 100% | HEALTHY |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 7 / 4 | 1,913 | 779 | 10 | 100% | HEALTHY |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 9 / 4 | 1,862 | 2,459 | 9 | 100% | HEALTHY |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 15 / 4 | 4,487 | 17,457 | 17 | 100% | HEALTHY |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 10 / 4 | 2,068 | 32 | 12 | 100% | HEALTHY |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 12 / 4 | 3,061 | 28 | 15 | 100% | HEALTHY |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 7 / 4 | 1,896 | 53 | 9 | 100% | HEALTHY |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 13 / 4 | 2,963 | 27 | 14 | 100% | HEALTHY |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 6 / 4 | 1,993 | 13 | 5 | 100% | HEALTHY |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 7 / 4 | 1,812 | 19 | 10 | 100% | HEALTHY |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 7 / 4 | 1,999 | 18 | 7 | 100% | HEALTHY |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 6 / 4 | 1,664 | 31 | 9 | 100% | HEALTHY |

### Wave Schedule (Waves 1–30)

| Wave | Focus | Branches | Words | Entities | Citations | Status |
|---:|---|---:|---:|---:|---:|---|
| 1–12 | Core Statewide Foundation, Bulk Collectors, OSINT & QA Certification (`b1_1`–`b12_2`) | 40 / 40 | 13,404 | 21,056 | 57 | Completed (`40/40`) |
| 13–21 | Deep Texas Grid Expansions: LNG/H2, RTC+B, LPT, AI/Fabs, SMR, Seams, SB 6, CDR, LTE, CCNs, Ports (`C13.*`–`C21.*`) | 36 / 36 | 9,189 | 79 | 36 | Completed (`76/76`) |
| 22–26 | HyVelocity H2, AI Atlas, OT/Sim Vendors, Uranium ISR, Composite Poles, Urban Vaults, Bethel CAES (`C22.*`–`C26.*`) | 20 / 20 | 3,162 | 78 | 21 | Completed (`96/96` · **12/12 Domains 100%**) |
| 27 | V2G School Buses, Salt-Cavern Gas Storage, Bastrop SpaceX/Co-op SCADA, 24/7 CFE VPPAs (`C27.*`) | 4 / 4 | 585 | 5 | 4 | Completed (**`100/100` Milestone!**) |
| 28 | ERCOT Master NPRR/NOGRR Matrix, NRG/SMT 1 GW DR, TCRF/DCRF Affordability, Bayou Bend Offshore CCS (`C28.*`) | 4 / 4 | 596 | 5 | 4 | Completed (`104/104`) |
| 29 | DFW Sub-Regions, Ship Channel/TNMP Texas City, LCRA Highland Lakes Hydro, LP&L/GSEC Antelope Elk (`C29.*`) | 4 / 4 | 551 | 7 | 4 | Completed (`108/108`) |
| 30 | Abilene/Childress 1 GW Stargate + SB 6, Google Solar DSM, Ajo 24 Hz PoW SSR, NOGRR245 RTDS/OPAL-RT HIL (`C30.*`) | 4 / 4 | 1,792 | 10 | 4 | Completed (`112/112`) |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA), DC Flow & Historical Replay** | `texasFaultTreeEngine.ts`, `FaultTreeAndReplayLab.tsx`, `SimulationExportAndCascadeView.tsx`, `texasPowerFlowDcSolver.ts`, `DcPowerFlowAndN1Lab.tsx` | [x] Completed | `ResilienceLab`: FTA, 5 incident replays, 6 Capex ROIs, PyPSA/MATPOWER + Phase I `DcPowerFlowAndN1Lab` (`B·θ=P`, LODF/PTDF) |
| **LOLP / ELCC / 4CP & N-1 Scorer** | `texasGridReliabilityMetrics.ts`, `ReliabilityMetricsAndN1View.tsx` | [x] Completed | Wired in `ResilienceLab`: NERC 0.1 LOLE, seasonal ELCC, Jun–Sep 4CP simulator, `<20ms` N-1/N-2 leaderboard |
| **254-County Explorer, Gas-Water & DER/VPP** | `TexasCountyExplorer.tsx`, `GasWaterNexusView.tsx`, `DerVppSmartMeterView.tsx` | [x] Completed | Live in Docker: 254-county table + exposure hubs/dedup, gas/water curves, 96-interval SMT duck curve |
| **LMP/RTC+B, BESS Co-Opt, AI PQ, Black-Start, Supply Chain & Seams** | `LmpMarketAndRtcView.tsx`, `texasBessArbitrageAndAncillaryEngine.ts`, `DataCenterAndLoadQueueLab.tsx`, `BlackStartAndProtectionView.tsx`, `SupplyChainAndQueueLab.tsx`, `SeamsAndDispatchableView.tsx` | [x] Completed | Phase H live (`index-8mvUtzke.js`): nodal LMP/RTC+B + 1h–8h BESS RTC+B co-opt engine, 24s PCC, 110 GW·s inertia, 465.8 GW funnel, HVDC seams |
| **DLR/Sag, Weather, Swarm Ops, 2026–2035 Horizons, Swing, LPT & Duck Curve** | `ConductorThermalAndSagLab.tsx`, `WildfireHailHurricaneLab.tsx`, `SwarmAndWaveOpsCenter.tsx`, `HorizonBenchmarkMatrixView.tsx`, `ExecutiveStressAuditCard.tsx`, `SubHourlyFrequencyLab.tsx`, `TransformerAssetHealthLab.tsx`, `SeasonalDispatchAndDuckCurveLab.tsx` | [x] Completed | Phase G+H live (`index-8mvUtzke.js`): all ResilienceLab modules organized cleanly + 1-click `.md`/`.json` Stress Audit |
| **Value Chain, Org Chart, Tech Stack & KML Export Hub** | `texasOrgOsintCatalog.ts`, `TexasOrgAndOsintView.tsx`, `texasTechCatalog.ts`, `TexasTechExplorer.tsx`, `CorpusExportAndKmlHub.tsx`, `/api/geo/layer/:layerName` | [x] Completed | Synced through Wave 29 (`5/5` catalog tests) + Phase I `Exports, KML & API Hub` wired in `CorpusAndSchema.tsx` |
| **Google 3D Tiles, Taxonomy Studio & Imagery/KML Audit** | `GoogleMaps3DTwin.tsx`, `TexasAssetTaxonomyStudio.tsx`, `FacilityImageryView.tsx`, `/api/config`, `/api/analytics/imagery`, `tx-layered-kml-exporter.ts` | [x] Completed | Live on `:3040`: key-scrubbed `/api/config`, server-side `/api/maps/satellite/:assetId`, 7,955 imagery + 5-layer KML (`5,601` placemarks) |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (serving Phase H `index-8mvUtzke.js` + live Wave 30 DB on `:3040` as `1001:1001`; Phase I rebuild queued once browser check clears `:3040`)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/` (`index-8mvUtzke.js`), `/api/snapshot` (200, 21,307 entities, 112/112 branches, 12/12 domains 100%), `/api/config` (`googleMapsEnabled: false, serverProxyMapsEnabled: true, eiaEnabled: true`), `/api/analytics/{imagery,seams,reserve,tdsp,quality,summary,network,dedup,graph,bundle}`, `/api/imagery` (200), `/api/backups` (200, 5 `.json.gz` backups)
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`Waves 3–30 + USPVDB + HIFLD + EIA-860 + OSM + Topology/County Enrichments` ingested, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (`gzip` level 9, 5-backup retention; `data/backups/` & `data/geo/` gitignored to keep repo light)
- **Git / PR Status:** Direct push to `origin/main` blocked by sandbox policy (`HTTP 403` on `main`); feature branch `autonomous/phase-b-waves` pushed cleanly with PR #1 (`https://github.com/Planet9V/dt-texas/pull/1`).

### Backup Log

| Timestamp (UTC) | Backup File | Compressed / Raw | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 04:23:58 | `data/backups/texas_grid_backup_20261218_042358.json.gz` | 1,246.4 KB / 15,234.2 KB | 21,307 (10 tables) | 0 | 5 / 5 |
| 2026-12-18 04:13:25 | `data/backups/texas_grid_backup_20261218_041325.json.gz` | 1,242.9 KB / 15,221.9 KB | 21,293 (10 tables) | 0 | 4 / 5 |
| 2026-12-18 04:12:42 | `data/backups/texas_grid_backup_20261218_041242.json.gz` | 1,240.5 KB / 15,211.4 KB | 21,282 (10 tables) | 0 | 3 / 5 |
| 2026-12-18 04:11:14 | `data/backups/texas_grid_backup_20261218_041114.json.gz` | 1,238.2 KB / 15,203.3 KB | 21,273 (10 tables) | 0 | 2 / 5 |
| 2026-12-18 04:09:50 | `data/backups/texas_grid_backup_20261218_040950.json.gz` | 1,235.7 KB / 15,195.0 KB | 21,264 (10 tables) | 0 | 1 / 5 |
