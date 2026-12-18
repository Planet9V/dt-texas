# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T03:41:55Z  
**Repository:** `Planet9V/dt-texas` (`main` local; PR #1 open at `https://github.com/Planet9V/dt-texas/pull/1` from `autonomous/phase-b-waves`)  
**Maintainer / Release Shepherd:** `verifier-pm`  
**Database Integrity:** `0` broken FKs (`PRAGMA foreign_key_check`) · `0` out-of-bounds coordinates (Texas bounds: `lat 25.7..36.6`, `lon -106.7..-93.4`)

---

## 1. 12-Hour Balanced Execution Plan & Milestone Checklist

| Window | Milestone | Owner(s) | Status |
|---|---|---|---|
| **H0–H1** | Foundation SQLite 10-table DB (`texas_grid.db`), Wave 1–2 baseline (8 branches, 194 entities), Docker `dt-texas-web` stack on port `3040` | Seed / Infra | [x] Completed |
| **H1–H2** | Operational pipeline: `scripts/ingest-queue.ts` (mtime-ordered queue + bounds/FK gate), `scripts/backup-db.ts` (`.json.gz` gzip compression + 5-file retention), `PROJECT_STATUS.md` | `@verifier-pm` | [x] Completed |
| **H2–H4** | Phase A UI & Server Parity: `/api/config`, `/api/imagery`, `/api/imagery/:assetId`, `/api/backups`, `GoogleMaps3DTwin.tsx` (`gmp-map-3d` + presets), enhanced `FacilityImageryView.tsx`, `DigitalTwinMap.tsx` toggle | `@platform-ui-3d` + `@verifier-pm` | [x] Completed |
| **H2–H5** | Public Geospatial Bulk Collectors (`usgs-uspvdb`, `hifld-grid`, `eia-bulk`, `osm-texas`, `eia-api-v2`) + Offline Topology Linker (`5,032/5,033`) + Cross-Source Dedup (`1,337` clusters) & 8-Zone Network Analytics (`370,018 MW`) | `@data-ingestor` + `@verifier-pm` | [x] Completed (`9/9` Collector Tests Pass) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (`texasOrgOsintCatalog.ts`, `texasTechCatalog.ts`) + Waves 3–17 (`60/60` total branches closing all Next-15 frontier counties) | `@osint-researcher` + `@verifier-pm` | [x] Waves 3–17 Completed (`60/60`) |
| **H3–H6** | Fault Tree Analysis, Spatial Cascade, Simulation Graph, Reliability (LOLP/ELCC/4CP/N-1), Gas-Water, DER/VPP/SMT, LMP/RTC+B, AI Power Quality & Black-Start Engines | `@platform-fault-sim` | [x] 35/35 Suite Tests Pass (+Supply Chain WIP) |
| **H6–H10** | Phase B + C + D UI Integration (`TexasOrgAndOsintView`, `TexasTechExplorer`, `TexasAssetTaxonomyStudio`, `ReliabilityMetricsAndN1View`, `TexasCountyExplorer`, `GasWaterNexusView`, `DerVppSmartMeterView`, `eiaEnabled: true`) | `@platform-ui-3d` + `@verifier-pm` | [x] Completed & Live on `:3040` |
| **H10–H12** | Phase E (`LmpMarketAndRtcView.tsx`, `DataCenterAndLoadQueueLab.tsx`, `BlackStartAndProtectionView.tsx`, `/api/analytics/*`) + Wave 18 (`POST /api/branches/custom`) + `tx-graph-integrity-audit.ts` | All + `@verifier-pm` | [ ] In Progress (`Wave 18`, Phase E) |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `60 / 60` (`100.0%` across Waves 1–17)
- **Total Corpus Words:** `19,226`
- **Canonical Entities:** `21,128` across `10` tables (`6,210` substations, `1,714` generation plants, `5,033` corridors, `12` data centers, `27` cascade arcs)
- **Verified Provenance Sources:** `78` (`72` unique URLs)
- **Live Open Data Streams:** `6 / 9` connected (`EIA_API_KEY` wired in Docker `eiaEnabled: true`; `api.eia.gov` returned `HTTP 403 API_KEY_INVALID`)
- **Open-Source Totality:** `81%` Public / `19%` CEII Proprietary Boundary
- **Cross-Source Entity Resolution & 8-Zone Analytics:** `1,337` equivalence clusters (`2,884` assets) in `tx_entity_resolution.json`; `370,018 MW` gen / `1,943,430 MVA` corridors / `29,337 MW` AI-LFL across 8 TX zones & Top-50 hubs in `tx_network_summary.json`
- **Broken Foreign Keys:** `0`

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 7,944 | 6,210 substations (incl. Panhandle/SPP, Trans-Pecos/WECC, South TX, MISO frontier subs), 1,714 gen plants, DC ties, gas hubs |
| `imagery_and_views` | 7,944 | Bound 1:1 to `fixed_assets` with 3D LookAt presets & visual tags |
| `transmission_corridors` | 5,033 | CREZ 345 kV, 765 kV STEP, HIFLD 69/138/345 kV lines (5,032/5,033 topology-linked), gas trunklines |
| `provenance_sources` | 78 | ERCOT, EIA, Potomac Economics IMM, Modo Energy, USGS, HIFLD, OSM, PUCT, SMT, RRC, NOAA, Google, TAMU, FERC, NRC, SEC 10-K, NERC, CEII |
| `der_and_loads` | 51 | Hyperscale/AI + AWS Comanche Peak + TSMC Brazos JETI + Oxy STRATOS DAC + CapMetro/DART/METRO EV depots + LNG, LFL, microgrids, VPPs |
| `org_and_osint_entities` | 31 | ERCOT, PUCT, RRC, TDSPs, REPs (TXU, Octopus), Rural Co-ops (North Plains, Rio Grande, ETEC), Munis, Non-ERCOT Seams, Gencos |
| `infra_constraints` | 27 | Panhandle/West GTCs, CRR basis/curtailment (`9.2 TWh`), frontier co-op reliability, solar hail stow, weak-grid SCR/PMU, NOGRR245/PRC-029-2 |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint, AEP TX, TNMP, Austin Energy, CPS Energy, PEC |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 7 / 4 | 2,413 | 256 | 7 | 100% | HEALTHY |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 4 / 4 | 1,464 | 774 | 7 | 100% | HEALTHY |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 5 / 4 | 1,230 | 2,452 | 5 | 100% | HEALTHY |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 11 / 4 | 3,753 | 17,447 | 13 | 100% | HEALTHY |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 3 / 4 | 970 | 24 | 5 | 75% | MODERATE |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 7 / 4 | 2,246 | 21 | 10 | 100% | HEALTHY |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 3 / 4 | 902 | 21 | 5 | 75% | MODERATE |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 4 / 4 | 1,319 | 12 | 6 | 100% | HEALTHY |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 4 / 4 | 1,365 | 11 | 3 | 100% | HEALTHY |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 3 / 4 | 778 | 13 | 6 | 75% | MODERATE |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 6 / 4 | 1,818 | 17 | 6 | 100% | HEALTHY |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 3 / 4 | 968 | 2 | 5 | 75% | MODERATE |

### Wave Schedule (Waves 1–17)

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
| 12 | Statewide Coordinate Bounds, Dedup & Simulation Readiness Certification (`b12_1`–`b12_2`) | 2 / 2 | 656 | 0 | 2 | Completed (`40/40`) |
| 13 | Gulf Coast LNG/H2, ERCOT RTC+B LMPs, LPT/765 kV Supply Chain, Munis & Co-ops (`C13.*`) | 4 / 4 | 1,462 | 14 | 4 | Completed (`44/44`) |
| 14 | Permian Oilfield 765 kV, Semiconductor/Fab Mega-Loads, SMR/Geothermal, NOGRR245 BESS (`C14.*`) | 4 / 4 | 1,297 | 10 | 5 | Completed (`48/48`) |
| 15 | Sync Condensers/FACTS/PMUs, Competitive REPs, Co-located PPAs/JETI, Coastal Hardening (`C15.*`) | 4 / 4 | 1,088 | 10 | 5 | Completed (`52/52`) |
| 16 | DAC/CCS Compression, Hail Stow Trackers, CRRs/West Curtailment, Transit EV Depots (`C16.*`) | 4 / 4 | 941 | 5 | 4 | Completed (`56/56`) |
| 17 | Next-15 Frontier Counties across Panhandle/SPP, Trans-Pecos/WECC, South TX & East TX/MISO (`C17.*`) | 4 / 4 | 1,034 | 12 | 3 | Completed (`60/60`) |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA)** | `src/utils/texasFaultTreeEngine.ts` + `src/components/FaultTreeAndReplayLab.tsx` -> `OperationsAndResilience.tsx` | [x] Completed | Wired in `ResilienceLab`: 4 TX top events, `AND`/`OR` gate graph, Minimal Cut Sets, interactive fault toggles |
| **Historical Replay + Capex ROI** | `texasFaultTreeEngine.ts` + `FaultTreeAndReplayLab.tsx` + `SimulationExportAndCascadeView.tsx` | [x] Completed | Wired in `ResilienceLab`: 5 historical replays, 6 Capex mitigations ROI comparator, SMT 24h profiles, PyPSA CSV & MATPOWER `.m` export |
| **LOLP / ELCC / 4CP & N-1 Scorer** | `src/utils/texasGridReliabilityMetrics.ts` + `ReliabilityMetricsAndN1View.tsx` -> `OperationsAndResilience.tsx` | [x] Completed | Phase C wired in `ResilienceLab`: NERC 0.1 LOLE, seasonal ELCC, Jun–Sep 4CP simulator, `<20ms` N-1/N-2 leaderboard |
| **254-County Explorer, Gas-Water & DER/VPP** | `TexasCountyExplorer.tsx`, `GasWaterNexusView.tsx`, `DerVppSmartMeterView.tsx` | [x] Completed | Phase D live in Docker (`index-DhBTzeGx.js`): 254-county table + queue button, gas/water freeze & drought curves, 96-interval SMT duck curve |
| **Value Chain & Supply Chain** | `src/data/texasOrgOsintCatalog.ts` + `TexasOrgAndOsintView.tsx` | [x] Completed | Wired in `CorpusAndSchema.tsx`: 5-stage Value Chain, 8 equipment bottlenecks, 12 TxEF/capex trackers + CSV exports |
| **Org Chart & Epistemic OSINT** | `TexasOrgAndOsintView.tsx` consuming `texasOrgOsintCatalog.ts` (5 sub-panes) | [x] Completed | Wired in `CorpusAndSchema.tsx`: 33 hierarchical org nodes, 14 epistemic OSINT signals, 6 single-point cut-sets + JSON/CSV export |
| **Tech Stack Matrix & Explorer** | `TexasTechExplorer.tsx` consuming `texasTechCatalog.ts` (33 technologies + exports) | [x] Completed | Wired in `CorpusAndSchema.tsx`: 7 subsystems, 33 techs, Recharts slices, comparison presets, CSV/JSON/Markdown exports |
| **Google 3D Tiles, Taxonomy Studio & Classifier** | `GoogleMaps3DTwin.tsx` + `TexasAssetTaxonomyStudio.tsx` + `FacilityImageryView.tsx` + `/api/config`, `/api/maps/satellite/:assetId` | [x] Completed | Live in Docker: key-scrubbed `/api/config`, server-side `/api/maps/satellite/:assetId`, 8 asset archetypes |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (Phase D rebuilt offline via `Dockerfile.local` / `npm run docker:local-rebuild`; running as `1001:1001` matching host UID for mutual SQLite WAL & `imagery_cache` RW)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/` (`index-DhBTzeGx.js`), `/api/snapshot` (200, 21,128 entities, 60/60 branches), `/api/config` (`googleMapsEnabled: false, serverProxyMapsEnabled: true, eiaEnabled: true`), `/api/imagery` (200), `/api/backups` (200, 5 `.json.gz` backups)
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`Waves 3–17 + USPVDB + HIFLD + EIA-860 + OSM + Topology/County Enrichments` ingested, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (`gzip` level 9, 5-backup retention; `data/backups/` & `data/geo/` gitignored to keep repo light)
- **Git / PR Status:** Direct push to `origin/main` blocked by sandbox policy (`HTTP 403` on `main`); feature branch `autonomous/phase-b-waves` pushed cleanly with PR #1 (`https://github.com/Planet9V/dt-texas/pull/1`).

### Backup Log

| Timestamp (UTC) | Backup File | Compressed / Raw | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 03:41:19 | `data/backups/texas_grid_backup_20261218_034119.json.gz` | 1,206.0 KB / 15,085.4 KB | 21,128 (10 tables) | 0 | 5 / 5 |
| 2026-12-18 03:39:43 | `data/backups/texas_grid_backup_20261218_033943.json.gz` | 1,202.9 KB / 15,071.3 KB | 21,113 (10 tables) | 0 | 4 / 5 |
| 2026-12-18 03:38:06 | `data/backups/texas_grid_backup_20261218_033806.json.gz` | 1,200.6 KB / 15,063.4 KB | 21,104 (10 tables) | 0 | 3 / 5 |
| 2026-12-18 03:35:29 | `data/backups/texas_grid_backup_20261218_033529.json.gz` | 1,197.3 KB / 15,050.9 KB | 21,089 (10 tables) | 0 | 2 / 5 |
| 2026-12-18 03:32:25 | `data/backups/texas_grid_backup_20261218_033225.json.gz` | 1,194.0 KB / 15,037.9 KB | 21,074 (10 tables) | 0 | 1 / 5 |
