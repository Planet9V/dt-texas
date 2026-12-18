# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T03:25:45Z  
**Repository:** `Planet9V/dt-texas` (`main`)  
**Maintainer / Release Shepherd:** `verifier-pm`  
**Database Integrity:** `0` broken FKs (`PRAGMA foreign_key_check`) · `0` out-of-bounds coordinates (Texas bounds: `lat 25.7..36.6`, `lon -106.7..-93.4`)

---

## 1. 12-Hour Balanced Execution Plan & Milestone Checklist

| Window | Milestone | Owner(s) | Status |
|---|---|---|---|
| **H0–H1** | Foundation SQLite 10-table DB (`texas_grid.db`), Wave 1–2 baseline (8 branches, 194 entities), Docker `dt-texas-web` stack on port `3040` | Seed / Infra | [x] Completed |
| **H1–H2** | Operational pipeline: `scripts/ingest-queue.ts` (mtime-ordered queue + bounds/FK gate), `scripts/backup-db.ts` (`.json.gz` gzip compression + 5-file retention), `PROJECT_STATUS.md` | `@verifier-pm` | [x] Completed |
| **H2–H4** | Phase A UI & Server Parity: `/api/config`, `/api/imagery`, `/api/imagery/:assetId`, `/api/backups`, `GoogleMaps3DTwin.tsx` (`gmp-map-3d` + presets), enhanced `FacilityImageryView.tsx`, `DigitalTwinMap.tsx` toggle | `@platform-ui-3d` + `@verifier-pm` | [x] Completed |
| **H2–H5** | Public Geospatial Bulk Collectors (`usgs-uspvdb`, `hifld-grid`, `eia-bulk`, `osm-texas`) + Offline Topology Linker (`5,032/5,033` corridors linked) & County Audit (`254/254` counties) | `@data-ingestor` + `@verifier-pm` | [x] Completed (`5/5` Collector Tests Pass) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (`texasOrgOsintCatalog.ts`, `texasTechCatalog.ts`) + Wave 3–11 (`b3_1`..`b11_2`) dossiers (`38/40` branches) | `@osint-researcher` + `@verifier-pm` | [x] Waves 3–11 + Catalogs Completed |
| **H3–H6** | Fault Tree Analysis (`AND`/`OR`, Minimal Cut Sets), Spatial Cascade, Simulation Graph, Reliability Metrics (LOLP/ELCC/4CP/N-1) & Historical Replay + Capex ROI Engine (`texasFaultTreeEngine.ts`, `texasSimulationGraph.ts`, `texasGridReliabilityMetrics.ts`, `FaultTreeAndReplayLab.tsx`, `SimulationExportAndCascadeView.tsx`) | `@platform-fault-sim` | [x] Core + Reliability Tests Pass (`20/20`) |
| **H6–H9** | Phase B Full Parity Integration (`TexasOrgAndOsintView.tsx`, `TexasTechExplorer.tsx`, `CorpusAndSchema.tsx`, `OperationsAndResilience.tsx`, `App.tsx`, 60fps 7,900+ asset scaling) + Offline Docker rebuild (`Dockerfile.local`) | `@platform-ui-3d` + `@verifier-pm` | [x] Completed & Live on `:3040` |
| **H8–H11** | Phase C (`TexasAssetTaxonomyStudio.tsx`, `ReliabilityMetricsAndN1View.tsx`, `/api/config` key-scrub + `/api/maps/satellite/:assetId`) + Wave 12 (`b12_1`..`b12_2`) QA synthesis | All + `@verifier-pm` | [ ] In Progress (`Wave 12`, Phase C) |
| **H11–H12** | Wave 13+ deep expansion, final ground-truth bounds/dedup/FK audit, offline Docker rebuild, backup & clean git push | All + `@verifier-pm` | [ ] Queued |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `38 / 40` (`95.0%`)
- **Total Corpus Words:** `12,748`
- **Canonical Entities:** `21,054` across `10` tables (`6,204` substations, `1,708` generation plants, `5,033` corridors, `12` data centers, `19` cascade arcs)
- **Verified Provenance Sources:** `55` (`50` unique URLs)
- **Live Open Data Streams:** `6 / 9` connected
- **Open-Source Totality:** `80%` Public / `20%` CEII Proprietary Boundary
- **Broken Foreign Keys:** `0`

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 7,932 | 6,204 substations across 254/254 TX counties, 1,708 generation plants (EIA-860 + USPVDB + USWTDB + TxEF/thermal/nuclear/BESS), DC ties, gas hubs |
| `imagery_and_views` | 7,932 | Bound 1:1 to `fixed_assets` with 3D LookAt presets & visual tags |
| `transmission_corridors` | 5,033 | CREZ 345 kV, 765 kV STEP, HIFLD 69/138/345 kV lines (5,032/5,033 topology-linked), gas trunklines |
| `provenance_sources` | 55 | ERCOT, EIA, USGS, HIFLD, OSM, PUCT, SMT, RRC, NOAA, Google, TAMU, FERC, SEC 10-K, NERC, CEII |
| `der_and_loads` | 40 | Hyperscale/AI campuses (incl. Vantage Frontier 1.4/2.0 GW), crypto LFL, Enchanted Rock/Fort Cavazos/TMC microgrids, ADER VPPs, NEVI EV |
| `org_and_osint_entities` | 23 | ERCOT, PUCT, RRC, TDSPs, Munis, Non-ERCOT Seams, Gencos, Hyperscalers, Enchanted Rock |
| `infra_constraints` | 19 | Panhandle/West/Valley/North-Houston GTCs, gas freeze, LFL FRT, cooling reservoirs, black-start cranking boundary, NERC CIP/IEEE 2030.5 |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint, AEP TX, TNMP, Austin Energy, CPS Energy, PEC |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 4 / 4 | 1,523 | 241 | 3 | 100% | HEALTHY |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 3 / 4 | 1,126 | 768 | 5 | 75% | MODERATE |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 3 / 4 | 680 | 2,450 | 3 | 75% | MODERATE |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 6 / 4 | 2,251 | 17,434 | 8 | 100% | HEALTHY |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 3 / 4 | 970 | 24 | 5 | 75% | MODERATE |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 4 / 4 | 1,441 | 16 | 7 | 100% | HEALTHY |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 3 / 4 | 902 | 21 | 5 | 75% | MODERATE |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 2 / 4 | 718 | 7 | 4 | 50% | MODERATE |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 3 / 4 | 1,029 | 11 | 2 | 75% | MODERATE |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 1 / 4 | 163 | 11 | 4 | 25% | HIGH |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 3 / 4 | 977 | 14 | 5 | 75% | MODERATE |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 3 / 4 | 968 | 2 | 4 | 75% | MODERATE |

### Wave Schedule (Waves 1–12)

| Wave | Focus | Branches | Words | Entities | Citations | Status |
|---:|---|---:|---:|---:|---:|---|
| 1 | Grid & OSINT Foundation (`b1_1`–`b1_4`) | 4 / 4 | 1,158 | 804 | 11 | Completed |
| 2 | Thermal, Renewables, Data Centers & Telemetry (`b2_1`–`b2_4`) | 4 / 4 | 682 | 1,653 | 8 | Completed (+USPVDB + EIA) |
| 3 | Permian 765/345 kV, ADER/VPP, Gas-Electric Coupling, Imagery Batch 1 (`b3_1`–`b3_4`) | 4 / 4 | 1,619 | 39 | 6 | Completed |
| 4 | DFW & Abilene AI Campuses, GTCs/Sync Condensers, Smart Meter AMI (`b4_1`–`b4_4`) | 4 / 4 | 1,327 | 23 | 6 | Completed |
| 5 | Houston Ship Channel, Austin–SA I-35, RGV/CFE Ties, Cooling Water (`b5_1`–`b5_4`) | 4 / 4 | 1,528 | 23 | 4 | Completed |
| 6 | Non-ERCOT Seams (SPP/MISO/WECC), Rooftop Solar, BESS Deep Dive, GIS Queue (`b6_1`–`b6_4`) | 4 / 4 | 1,535 | 1,058 | 4 | Completed |
| 7 | Texas Energy Fund Gas, 765 kV STEP, EV NEVI, Tech Stack Matrix (`b7_1`–`b7_4`) | 4 / 4 | 1,470 | 12 | 4 | Completed |
| 8 | Genco/TDSP 10-K OSINT, Substation Visual Classifier, TAMU/PyPSA Bridges, Extreme Weather (`b8_1`–`b8_4`) | 4 / 4 | 1,353 | 6 | 4 | Completed |
| 9 | OSM Overpass, HIFLD Reconciliation, County Audit & Topology Links (`b9_1`–`b9_2`) | 2 / 2 | 725 | 17,373 | 1 | Completed |
| 10 | Commercial Microgrids & ERCOT Black-Start Topology (`b10_1`–`b10_2`) | 2 / 2 | 675 | 6 | 4 | Completed |
| 11 | Google Earth Change Detection & NERC CIP / IEEE 1547/2030.5 (`b11_1`–`b11_2`) | 2 / 2 | 676 | 2 | 3 | Completed |
| 12 | Statewide Coordinate Bounds, Dedup & Simulation Readiness Certification (`b12_1`–`b12_2`) | 0 / 2 | 0 | 0 | 0 | In Progress (`@osint-researcher`) |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA)** | `src/utils/texasFaultTreeEngine.ts` + `src/components/FaultTreeAndReplayLab.tsx` -> `OperationsAndResilience.tsx` | [x] Completed | Wired in `ResilienceLab`: 4 TX top events, `AND`/`OR` gate graph, Minimal Cut Sets, interactive fault toggles (20/20 tests pass) |
| **Historical Replay + Capex ROI** | `texasFaultTreeEngine.ts` + `FaultTreeAndReplayLab.tsx` + `SimulationExportAndCascadeView.tsx` | [x] Completed | Wired in `ResilienceLab`: 5 historical replays, 6 Capex mitigations ROI comparator, SMT 24h profiles, PyPSA CSV & MATPOWER `.m` export |
| **Value Chain Explorer** | `src/data/texasOrgOsintCatalog.ts` (`TEXAS_VALUE_CHAIN`) + `TexasOrgAndOsintView.tsx` | [x] Completed | Wired in `CorpusAndSchema.tsx`: 5-stage Texas Energy Value Chain explorer |
| **Supply Chain Bottlenecks** | `src/data/texasOrgOsintCatalog.ts` (`TEXAS_SUPPLY_CHAIN`) + `TexasOrgAndOsintView.tsx` | [x] Completed | Wired in `CorpusAndSchema.tsx`: 8 equipment bottlenecks (LPTs, 345/765 kV breakers, gas turbines, HVDC, LFP) + CSV export |
| **Capital Investments / TEF Tracker** | `src/data/texasOrgOsintCatalog.ts` (`TEXAS_INVESTMENTS`) + `TexasOrgAndOsintView.tsx` | [x] Completed | Wired in `CorpusAndSchema.tsx`: 12 TxEF ($4.1B / 5,446 MW), TDSP resilience & 765 kV STEP programs + CSV export |
| **Org Chart & Epistemic OSINT** | `TexasOrgAndOsintView.tsx` consuming `texasOrgOsintCatalog.ts` (5 sub-panes) | [x] Completed | Wired in `CorpusAndSchema.tsx`: 33 hierarchical org nodes, 14 epistemic OSINT signals, 6 single-point cut-sets + JSON/CSV export |
| **Tech Stack Matrix & Explorer** | `TexasTechExplorer.tsx` consuming `texasTechCatalog.ts` (33 technologies + exports) | [x] Completed | Wired in `CorpusAndSchema.tsx`: 7 subsystems, 33 techs, Recharts slices, comparison presets, CSV/JSON/Markdown exports |
| **Google 3D Tiles + Visual Classifier** | `GoogleMaps3DTwin.tsx` (`gmp-map-3d` + presets) + enhanced `FacilityImageryView.tsx` + `/api/config`, `/api/imagery/:assetId` | [x] Completed | Rebuilt & live in Docker `dt-texas-web`: Phase C key-scrubbing & `TexasAssetTaxonomyStudio.tsx` underway |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (rebuilt offline via `Dockerfile.local` / `npm run docker:local-rebuild` from `dt-texas-base:local`)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/api/snapshot` (200, 21,054 entities), `/api/config` (200), `/api/imagery` (200), `/api/backups` (200, 5 `.json.gz` backups)
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`Wave 3–11 + USPVDB + HIFLD + EIA-860 + OSM + Topology/County Enrichments` ingested, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (`gzip` level 9, 5-backup retention; `data/backups/` & `data/geo/` gitignored to keep repo light)

### Backup Log

| Timestamp (UTC) | Backup File | Compressed / Raw | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 03:25:23 | `data/backups/texas_grid_backup_20261218_032523.json.gz` | 1,184.4 KB / 14,954.5 KB | 21,054 (10 tables) | 0 | 5 / 5 |
| 2026-12-18 03:22:52 | `data/backups/texas_grid_backup_20261218_032252.json.gz` | 1,179.9 KB / 14,939.8 KB | 21,034 (10 tables) | 0 | 4 / 5 |
| 2026-12-18 03:19:01 | `data/backups/texas_grid_backup_20261218_031901.json.gz` | 1,133.7 KB / 14,673.5 KB | 21,008 (10 tables) | 0 | 3 / 5 |
| 2026-12-18 03:17:31 | `data/backups/texas_grid_backup_20261218_031731.json.gz` | 1,129.8 KB / 14,653.0 KB | 20,978 (10 tables) | 0 | 2 / 5 |
| 2026-12-18 03:15:21 | `data/backups/texas_grid_backup_20261218_031521.json.gz` | 962.5 KB / 12,000.9 KB | 17,519 (10 tables) | 0 | 1 / 5 |
