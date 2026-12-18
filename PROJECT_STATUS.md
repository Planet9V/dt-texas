# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T03:12:15Z  
**Repository:** `Planet9V/dt-texas` (`main`)  
**Maintainer / Release Shepherd:** `verifier-pm`  
**Database Integrity:** `0` broken FKs (`PRAGMA foreign_key_check`) · `0` out-of-bounds coordinates (Texas bounds: `lat 25.7..36.6`, `lon -106.7..-93.4`)

---

## 1. 12-Hour Balanced Execution Plan & Milestone Checklist

| Window | Milestone | Owner(s) | Status |
|---|---|---|---|
| **H0–H1** | Foundation SQLite 10-table DB (`texas_grid.db`), Wave 1–2 baseline (8 branches, 194 entities), Docker `dt-texas-web` stack on port `3040` | Seed / Infra | [x] Completed |
| **H1–H2** | Operational pipeline: `scripts/ingest-queue.ts` (mtime-ordered queue + bounds/FK gate), `scripts/backup-db.ts` (10-table JSON backup + 12-snapshot retention), `PROJECT_STATUS.md` | `@verifier-pm` | [x] Completed |
| **H2–H4** | Phase A UI & Server Parity: `/api/config`, `/api/imagery`, `/api/imagery/:assetId`, `/api/backups`, `GoogleMaps3DTwin.tsx` (`gmp-map-3d` + presets), enhanced `FacilityImageryView.tsx`, `DigitalTwinMap.tsx` toggle | `@platform-ui-3d` + `@verifier-pm` | [x] Completed |
| **H2–H5** | Public Geospatial Bulk Collectors: `usgs-uspvdb.ts` (+159 TX solar farms / +318 entities ingested), `hifld-grid.ts`, `eia-bulk.ts`, resilient `osm-texas.ts`, `google-geospatial.ts` | `@data-ingestor` + `@verifier-pm` | [ ] In Progress (USPVDB Done) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (`texasOrgOsintCatalog.ts`, `texasTechCatalog.ts`) + Wave 3 (`b3_1`..`b3_4`) & Wave 4 (`b4_1`..`b4_4`) dossiers | `@osint-researcher` + `@verifier-pm` | [ ] In Progress |
| **H3–H6** | Fault Tree Analysis (`AND`/`OR`, Minimal Cut Sets), Spatial Cascade & Historical Replay + Capex ROI Engine (`texasFaultTreeEngine.ts`, `FaultTreeAndReplayLab.tsx`) | `@platform-fault-sim` | [ ] In Progress (Module Ready) |
| **H6–H9** | Phase B Full Parity Integration (`TexasOrgAndOsintView.tsx`, `TexasTechExplorer.tsx`, `CorpusAndSchema.tsx`, `OperationsAndResilience.tsx`) + Docker rebuild & health verification | `@platform-ui-3d` + `@verifier-pm` | [ ] In Progress |
| **H8–H11** | Waves 5–10 scheduled deep-research execution (Houston Ship Channel, I-35, Non-ERCOT seams, TEF Gas, 765 kV STEP, OSM/HIFLD reconciliation, Microgrids/Black-Start) | `@osint-researcher` + `@data-ingestor` + `@verifier-pm` | [ ] Queued |
| **H11–H12** | Waves 11–12 final ground-truth bounds/dedup/FK audit, simulation readiness certification, final backup & release tag | All + `@verifier-pm` | [ ] Queued |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `8 / 40` (`20.0%`)
- **Total Corpus Words:** `1,840`
- **Canonical Entities:** `512` across `10` tables
- **Verified Provenance Sources:** `19` (`19` unique URLs)
- **Live Open Data Streams:** `6 / 9` connected
- **Open-Source Totality:** `82%` Public / `18%` CEII Proprietary Boundary
- **Broken Foreign Keys:** `0`

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 219 | Nuclear, gas, coal, wind, 163 solar PV (incl. 159 USPVDB), BESS, substations, DC ties, gas hubs |
| `imagery_and_views` | 219 | Bound 1:1 to `fixed_assets` with 3D LookAt presets & visual tags |
| `provenance_sources` | 19 | ERCOT, EIA, USGS, HIFLD, OSM, PUCT, SMT, RRC, NOAA, Google, TAMU, FERC, CEII |
| `transmission_corridors` | 10 | CREZ 345 kV, Houston Import, Valley Import, DC tie links, gas trunklines |
| `org_and_osint_entities` | 10 | ERCOT, PUCT, RRC, Oncor, CenterPoint, Vistra, NRG, LCRA, Lancium, Tesla |
| `der_and_loads` | 9 | Hyperscale/AI campuses, crypto LFL, Tesla/Base Power ADER VPPs, rooftop solar |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint, AEP TX, TNMP, Austin Energy, CPS Energy, PEC |
| `infra_constraints` | 6 | Panhandle/West/Valley GTCs, gas freeze cascade, LFL FRT, reservoir cooling |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 1 / 4 | 364 | 10 | 2 | 25% | HIGH |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 1 / 4 | 298 | 24 | 1 | 25% | HIGH |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 2 / 4 | 328 | 389 | 2 | 50% | MODERATE |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 1 / 4 | 261 | 37 | 3 | 25% | HIGH |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 1 / 4 | 235 | 11 | 2 | 25% | HIGH |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 0 / 4 | 0 | 0 | 1 | 0% | CRITICAL |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 1 / 4 | 191 | 11 | 1 | 25% | HIGH |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 0 / 4 | 0 | 0 | 1 | 0% | CRITICAL |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 0 / 4 | 0 | 0 | 1 | 0% | CRITICAL |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 1 / 4 | 163 | 11 | 3 | 25% | HIGH |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 0 / 4 | 0 | 0 | 1 | 0% | CRITICAL |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 0 / 4 | 0 | 0 | 1 | 0% | CRITICAL |

### Wave Schedule (Waves 1–12)

| Wave | Focus | Branches | Words | Entities | Citations | Status |
|---:|---|---:|---:|---:|---:|---|
| 1 | Grid & OSINT Foundation (`b1_1`–`b1_4`) | 4 / 4 | 1,158 | 76 | 11 | Completed |
| 2 | Thermal, Renewables, Data Centers & Telemetry (`b2_1`–`b2_4`) | 4 / 4 | 682 | 411 | 8 | Completed (+USPVDB 318) |
| 3 | Permian 765/345 kV, ADER/VPP, Gas-Electric Coupling, Imagery Batch 1 (`b3_1`–`b3_4`) | 0 / 4 | 0 | 0 | 0 | In Progress (`@osint-researcher`) |
| 4 | DFW & Abilene AI Campuses, GTCs/Sync Condensers, Smart Meter AMI (`b4_1`–`b4_4`) | 0 / 4 | 0 | 0 | 0 | Queued |
| 5 | Houston Ship Channel, Austin–SA I-35, RGV/CFE Ties, Cooling Water (`b5_1`–`b5_4`) | 0 / 4 | 0 | 0 | 0 | Queued |
| 6 | Non-ERCOT Seams (SPP/MISO/WECC), Google Solar API, BESS Deep Dive, GIS Queue (`b6_1`–`b6_4`) | 0 / 4 | 0 | 0 | 0 | Queued |
| 7 | Texas Energy Fund Gas, 765 kV STEP, EV NEVI, Tech Stack Matrix (`b7_1`–`b7_4`) | 0 / 4 | 0 | 0 | 0 | Queued |
| 8 | Genco/TDSP 10-K OSINT, Substation Visual Classifier, TAMU/PyPSA Bridges, Extreme Weather (`b8_1`–`b8_4`) | 0 / 4 | 0 | 0 | 0 | Queued |
| 9 | OSM Overpass & HIFLD Texas Substation Reconciliation (`b9_1`–`b9_2`) | 0 / 2 | 0 | 0 | 0 | Queued |
| 10 | Commercial Microgrids & ERCOT Black-Start Topology (`b10_1`–`b10_2`) | 0 / 2 | 0 | 0 | 0 | Queued |
| 11 | Google Earth Change Detection & NERC CIP / IEEE 1547/2030.5 (`b11_1`–`b11_2`) | 0 / 2 | 0 | 0 | 0 | Queued |
| 12 | Statewide Coordinate Bounds, Dedup & Simulation Readiness Certification (`b12_1`–`b12_2`) | 0 / 2 | 0 | 0 | 0 | Queued |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA)** | `src/utils/texasFaultTreeEngine.ts` + `src/components/FaultTreeAndReplayLab.tsx` | [ ] In Progress | Module verified & posted by `@platform-fault-sim`; Phase B UI wiring into `OperationsAndResilience.tsx` underway |
| **Historical Replay + Capex ROI** | `texasFaultTreeEngine.ts` + `FaultTreeAndReplayLab.tsx` -> `OperationsAndResilience.tsx` | [ ] In Progress | Hourly replay across 5 incidents + 6 capital mitigations ready; awaiting Phase B wiring & rebuild |
| **Value Chain Explorer** | `src/data/texasOrgOsintCatalog.ts` (`TEXAS_VALUE_CHAIN`) + `TexasOrgAndOsintView.tsx` | [ ] In Progress | Upstream Gas -> Generation/Storage -> EHV/DC Ties -> TDSP/AMI -> DER/VPP & AI Compute stages |
| **Supply Chain Bottlenecks** | `src/data/texasOrgOsintCatalog.ts` (`TEXAS_SUPPLY_CHAIN`) + `TexasOrgAndOsintView.tsx` | [ ] In Progress | LPTs, 345/765 kV breakers, gas turbines, HVDC converters, LFP cells lead times & OEMs (GE Vernova, Siemens Energy, Hitachi, Hyundai, Megapack) |
| **Capital Investments / TEF Tracker** | `src/data/texasOrgOsintCatalog.ts` (`TEXAS_INVESTMENTS`) + `TexasOrgAndOsintView.tsx` | [ ] In Progress | Texas Energy Fund ($4.1B executed across 9 loans / 5,446 MW gas), TDSP resilience filings, 765 kV STEP capex |
| **Org Chart & Epistemic OSINT** | `TexasOrgAndOsintView.tsx` consuming `texasOrgOsintCatalog.ts` (5 sub-panes) | [ ] Partial | Baseline 10-entity OSINT registry live; full 5-pane org tree, epistemic signal matrix & single-point deps awaiting Phase B wiring |
| **Tech Stack Matrix & Explorer** | `TexasTechExplorer.tsx` consuming `texasTechCatalog.ts` (25+ technologies + exports) | [ ] Partial | Baseline 6-layer table live; interactive Recharts lifecycle/vendor explorer + MD/CSV/JSON export in progress |
| **Google 3D Tiles + Visual Classifier** | `GoogleMaps3DTwin.tsx` (`gmp-map-3d` + presets) + enhanced `FacilityImageryView.tsx` + `/api/config`, `/api/imagery/:assetId` | [x] Completed | Rebuilt & live in Docker `dt-texas-web`: runtime `/api/config` (`googleMapsEnabled: true`), `gmp-map-3d` WebGL2 + TX camera presets + SVG fallback toggle, `/api/imagery/:assetId`, `/api/backups`, visual tag filters |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (`serving live 512-entity SQLite corpus via bind mount`)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/api/snapshot` (200, 512 entities), `/api/config` (`googleMapsEnabled: true`), `/api/imagery` (200), `/api/backups` (200, 2 backups)
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`bulk_usgs_uspvdb_20261218T031127Z.json` ingested: +318 entities, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (exports all 10 canonical tables + plan/logs; retains latest `12` snapshots)

### Backup Log

| Timestamp (UTC) | Backup File | Size | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 03:12:02 | `data/backups/texas_grid_backup_20261218_031202.json` | 506.4 KB | 512 (10 tables) | 0 | 2 / 12 |
| 2026-12-18 03:06:48 | `data/backups/texas_grid_backup_20261218_030648.json` | 190.0 KB | 194 (10 tables) | 0 | 1 / 12 |
