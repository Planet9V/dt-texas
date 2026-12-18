# Planet9V/dt-texas — Texas Energy Digital Twin Project Status

**Last Updated:** 2026-12-18T04:03:45Z  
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
| **H2–H5** | Public Geospatial Bulk Collectors + Topology Linker + Dedup (`1,337` clusters) + Analytics Bundle + Hosting Rank + PyPSA/MATPOWER CLI + Imagery/URL/KML Audit + Non-ERCOT Seams/HVDC Audit (`5,606 MW`) | `@data-ingestor` + `@verifier-pm` | [x] Completed (`16/16` Collector Tests Pass) |
| **H3–H6** | Deep OSINT & `dt-ams` Domain Catalogs (`38` org nodes / `$231.08B`, `37` grid techs synced w/ Waves 13–21) + Waves 3–22 (`80/80` branches, `23,257` words) | `@osint-researcher` + `@verifier-pm` | [x] Waves 3–22 + Catalogs Completed (`80/80`) |
| **H3–H6** | Full Simulation Suite: Fault Tree, Spatial Cascade, PyPSA/MATPOWER, LOLP/ELCC/4CP/N-1, Gas-Water, DER/VPP/SMT, LMP/RTC+B, AI Power Quality, Black-Start/SCR, Supply Chain, IEEE 738 DLR/Sag & Wildfire/Hail/Hurricane | `@platform-fault-sim` | [x] Completed (`48/48` Engine Tests Pass) |
| **H6–H12** | Phase B–F Full Parity Integration (`SwarmAndWaveOpsCenter`, `ConductorThermalAndSagLab`, `WildfireHailHurricaneLab`, `/api/analytics/graph`, `/api/analytics/bundle`, Vite `manualChunks` + `React.lazy`) + Offline Docker Rebuild & PR #1 | `@platform-ui-3d` + `@verifier-pm` | [x] Completed & Live on `:3040` (`index-ckRoYM8E.js`) |

---

## 2. Corpus KPIs & Canonical Table Distribution

- **Completed Branches:** `80 / 80` (`100.0%` across Waves 1–22)
- **Total Corpus Words:** `23,257`
- **Canonical Entities:** `21,176` across `10` tables (`6,212` substations, `1,714` generation plants, `5,033` corridors, `12` data centers, `34` cascade arcs)
- **Verified Provenance Sources:** `97` (`91` unique URLs)
- **Live Open Data Streams:** `6 / 9` connected (`EIA_API_KEY` wired in Docker `eiaEnabled: true`; `api.eia.gov` returned `HTTP 403 API_KEY_INVALID`)
- **Open-Source Totality:** `81%` Public / `19%` CEII Proprietary Boundary
- **Graph, Imagery, Seams & Simulation Exports:** `1,337` dedup clusters (`tx_entity_resolution.json`); `951` operators (`tx_operator_portfolios.json`); `1,731` gen proximity (`tx_generation_proximity.json`); `4,999` >=138 kV hosting ranks (`tx_substation_lfl_hosting.json`); `51.6 KB` bundle (`tx_corpus_analytics_bundle.json`); `93.35%` backbone (`tx_graph_audit.json`); `7,947` 1:1 imagery/URL/KML parity (`tx_imagery_coverage.json`); `5` active + `2` planned (`5,606 MW`) async HVDC/VFT ties & SPP/MISO/WECC seams (`tx_seams_boundary_audit.json`); All-Texas PyPSA + MATPOWER (`data/sim/`, `2.2 MB`)
- **Broken Foreign Keys:** `0` · **Test Suite:** `64 / 64` tests passing (`48/48` simulation engines + `16/16` collectors)

| Canonical Table | Records | Notes |
|---|---:|---|
| `fixed_assets` | 7,947 | 6,212 substations across 254/254 TX counties, 1,714 gen plants (`370,018 MW`), Sage/Meta EGS, DC ties, gas hubs |
| `imagery_and_views` | 7,947 | Bound 1:1 to `fixed_assets` (`100%` valid Google Earth/Maps/Street View URLs across 8 zones & 254 counties) |
| `transmission_corridors` | 5,033 | CREZ 345 kV, 765 kV STEP, HIFLD 69/138/345 kV lines (5,032/5,033 topology-linked), gas trunklines |
| `provenance_sources` | 97 | ERCOT CDR/LLF/Outage Scheduler, EIA, Potomac Economics IMM, Modo Energy, USGS, HIFLD, OSM, PUCT, RRC, SAO, NOAA, Google, TAMU, FERC, NRC, SEC 10-K |
| `der_and_loads` | 61 | Hyperscale/AI + HyVelocity/Labrador H2 + Dow Oyster Creek VIII CHP + Semiconductor/Smackover Li + Seaports + Desal/Irrigation + LNG/VPPs |
| `org_and_osint_entities` | 37 | ERCOT, PUCT, RRC, TDSPs, REPs, Rural Co-ops, Sage Geosystems/EGS, Standard Lithium, Anterix, Quanta/MYR, HVDC Seams, Munis, Gencos |
| `infra_constraints` | 34 | PUCT CCNs, ERCOT Sec 3.1 thermal outage overlap (`15-22 GW`), Winter 26/27 CDR, SB 6 §25.194, EO 14420, §25.55/§3.65, FLISR/OMS, Private LTE |
| `telemetry_streams` | 9 | ERCOT fuel mix/supply/SPP, EIA-930, USGS, OSM, NOAA, Google Solar, CEII gap |
| `distribution_zones` | 7 | Oncor, CenterPoint, AEP TX, TNMP, Austin Energy, CPS Energy, PEC |
| `outage_and_stress_events` | 4 | Uri (Feb 2021), Aug 2023 Heat Dome, Sep 2023 EEA2, Hurricane Beryl (Jul 2024) |

---

## 3. All 12 Texas Energy Domains & Wave Progress

### Domain Coverage Matrix

| Code | Domain ID | Domain Name | Branches | Words | Entities | Citations | Completion | Gap Priority |
|---|---|---|---:|---:|---:|---:|---:|---|
| `D01` | `dom-governance` | Grid Governance, ERCOT & OSINT | 10 / 4 | 3,107 | 258 | 10 | 100% | HEALTHY |
| `D02` | `dom-thermal` | Thermal & Nuclear Generation | 5 / 4 | 1,630 | 775 | 8 | 100% | HEALTHY |
| `D03` | `dom-renewables` | Wind, Solar & Grid-Scale BESS | 6 / 4 | 1,396 | 2,454 | 6 | 100% | HEALTHY |
| `D04` | `dom-transmission` | Transmission Lines & Substations | 13 / 4 | 4,196 | 17,454 | 15 | 100% | HEALTHY |
| `D05` | `dom-distribution` | Distribution, TDSPs & Smart Meters | 5 / 4 | 1,339 | 26 | 7 | 100% | HEALTHY |
| `D06` | `dom-der-vpp` | DER, Rooftop Solar, VPPs & Microgrids | 8 / 4 | 2,435 | 22 | 11 | 100% | HEALTHY |
| `D07` | `dom-datacenters` | Data Centers & Large Flexible Loads | 3 / 4 | 902 | 21 | 5 | 75% | MODERATE |
| `D08` | `dom-cross-infra` | Gas-Electric, Water & Cooling | 10 / 4 | 2,537 | 22 | 11 | 100% | HEALTHY |
| `D09` | `dom-geospatial` | Google Maps/Earth Imagery & Classifier | 5 / 4 | 1,564 | 12 | 4 | 100% | HEALTHY |
| `D10` | `dom-telemetry` | Live Telemetry & Grid Operations | 6 / 4 | 1,365 | 16 | 9 | 100% | HEALTHY |
| `D11` | `dom-resilience` | Outages, GTCs & Resilience Replay | 6 / 4 | 1,818 | 17 | 6 | 100% | HEALTHY |
| `D12` | `dom-tech-sim` | Tech Stack, Vendors & Sim Bridges | 3 / 4 | 968 | 2 | 5 | 75% | MODERATE |

### Wave Schedule (Waves 1–22)

| Wave | Focus | Branches | Words | Entities | Citations | Status |
|---:|---|---:|---:|---:|---:|---|
| 1–12 | Core Statewide Foundation, Bulk Collectors, OSINT & QA Certification (`b1_1`–`b12_2`) | 40 / 40 | 13,404 | 21,056 | 57 | Completed (`40/40`) |
| 13 | Gulf Coast LNG/H2, ERCOT RTC+B LMPs, LPT/765 kV Supply Chain, Munis & Co-ops (`C13.*`) | 4 / 4 | 1,462 | 14 | 4 | Completed (`44/44`) |
| 14 | Permian Oilfield 765 kV, Semiconductor/Fab Mega-Loads, SMR/Geothermal, NOGRR245 BESS (`C14.*`) | 4 / 4 | 1,297 | 10 | 5 | Completed (`48/48`) |
| 15 | Sync Condensers/FACTS/PMUs, Competitive REPs, Co-located PPAs/JETI, Coastal Hardening (`C15.*`) | 4 / 4 | 1,088 | 10 | 5 | Completed (`52/52`) |
| 16 | DAC/CCS Compression, Hail Stow Trackers, CRRs/West Curtailment, Transit EV Depots (`C16.*`) | 4 / 4 | 941 | 5 | 4 | Completed (`56/56`) |
| 17 | Next-15 Frontier Counties across Panhandle/SPP, Trans-Pecos/WECC, South TX & East TX/MISO (`C17.*`) | 4 / 4 | 1,034 | 12 | 3 | Completed (`60/60`) |
| 18 | SB 6 / 4CP TCOS, §25.55/§3.65 Weatherization, Wildfire Liability/Ratings, HVDC Seams (`C18.*`) | 4 / 4 | 920 | 8 | 4 | Completed (`64/64`) |
| 19 | Winter 26/27 CDR & SB 6 Discounting, HV Workforce/EPCs, Eagle Ford/Haynesville, Brownsville LNG (`C19.*`) | 4 / 4 | 856 | 5 | 3 | Completed (`68/68`) |
| 20 | Desalination/Produced-Water, Ogallala Irrigation, HCAP/ORDC/VOLL Scarcity, Private LTE (`C20.*`) | 4 / 4 | 787 | 5 | 4 | Completed (`72/72`) |
| 21 | PUCT 180-day CCNs, Smackover Lithium/Solar Fabs, Seaports/Cranes, FLISR/AMI OMS (`C21.*`) | 4 / 4 | 804 | 5 | 4 | Completed (`76/76`) |
| 22 | HyVelocity H2/Labrador, Chemical CHP Cogen, Sage/XGS EGS Geothermal, Outage Scheduler Derates (`C22.*`) | 4 / 4 | 664 | 6 | 4 | Completed (`80/80`) |

---

## 4. `dt-ams` Parity Feature Checklist

| Capability | Target Implementation | Status | Notes |
|---|---|---|---|
| **Fault Tree Analysis (FTA) & Historical Replay** | `texasFaultTreeEngine.ts`, `FaultTreeAndReplayLab.tsx`, `SimulationExportAndCascadeView.tsx` | [x] Completed | Wired in `ResilienceLab`: 4 TX top events, Minimal Cut Sets, 5 incident replays, 6 Capex ROIs, PyPSA/MATPOWER export |
| **LOLP / ELCC / 4CP & N-1 Scorer** | `texasGridReliabilityMetrics.ts`, `ReliabilityMetricsAndN1View.tsx` | [x] Completed | Wired in `ResilienceLab`: NERC 0.1 LOLE, seasonal ELCC, Jun–Sep 4CP simulator, `<20ms` N-1/N-2 leaderboard |
| **254-County Explorer, Gas-Water & DER/VPP** | `TexasCountyExplorer.tsx`, `GasWaterNexusView.tsx`, `DerVppSmartMeterView.tsx` | [x] Completed | Live in Docker: 254-county table + exposure hubs/dedup, gas/water curves, 96-interval SMT duck curve |
| **LMP/RTC+B, AI Power Quality, Black-Start & Supply Chain** | `LmpMarketAndRtcView.tsx`, `DataCenterAndLoadQueueLab.tsx`, `BlackStartAndProtectionView.tsx`, `SupplyChainAndQueueLab.tsx` | [x] Completed | Live in Docker: nodal LMP/RTC+B, 24s PCC/PRC-029-2, 110 GW·s inertia/SCR, 465.8 GW queue funnel |
| **DLR/Thermal Sag, Multi-Hazard Weather & Swarm Ops** | `ConductorThermalAndSagLab.tsx`, `WildfireHailHurricaneLab.tsx`, `SwarmAndWaveOpsCenter.tsx`, `/api/analytics/graph`, `/api/analytics/bundle` | [x] Completed | Phase F live in Docker (`index-ckRoYM8E.js`, `manualChunks` + `React.lazy`, 0 Vite warnings) |
| **Value Chain, Org Chart & Epistemic OSINT** | `texasOrgOsintCatalog.ts`, `TexasOrgAndOsintView.tsx` | [x] Completed | Synced w/ Waves 13–21 (`38` org nodes, `20` OSINT signals, `$231.08B` capex, 6 cut-sets, 5-stage Value Chain, 8 bottlenecks) |
| **Tech Stack Matrix & Explorer** | `texasTechCatalog.ts`, `TexasTechExplorer.tsx` | [x] Completed | Synced w/ Waves 13–21 (`37` grid technologies, `7` subsystems, `19` open standards, CSV/JSON/Markdown exports) |
| **Google 3D Tiles, Taxonomy Studio & Classifier** | `GoogleMaps3DTwin.tsx`, `TexasAssetTaxonomyStudio.tsx`, `FacilityImageryView.tsx`, `/api/config`, `/api/maps/satellite/:assetId` | [x] Completed | Live in Docker: key-scrubbed `/api/config`, server-side `/api/maps/satellite/:assetId`, 8 asset archetypes |

---

## 5. Docker `dt-texas-web` Container Status & Backup Log

### Container Runtime Status
- **Service:** `dt-texas-web` (`planet9v/dt-texas:latest`)
- **Container Status:** `Up (healthy)` (Phase F rebuilt offline via `Dockerfile.local` / `npm run docker:local-rebuild`; running as `1001:1001` matching host UID for mutual SQLite WAL & `imagery_cache` RW)
- **Port Binding:** `0.0.0.0:3040->3040/tcp`
- **Healthcheck:** `curl -sf http://localhost:3040/api/snapshot` (`interval: 20s`, `timeout: 5s`, `retries: 3`)
- **Runtime Endpoints Verified:** `/` (`index-ckRoYM8E.js`), `/api/snapshot` (200, 21,176 entities, 80/80 branches), `/api/config` (`googleMapsEnabled: false, serverProxyMapsEnabled: true, eiaEnabled: true`), `/api/analytics/summary`, `/api/analytics/network`, `/api/analytics/dedup`, `/api/analytics/graph`, `/api/analytics/bundle`, `/api/imagery` (200), `/api/backups` (200, 5 `.json.gz` backups)
- **Bind Mounts:** `./data:/app/data`, `./corpus:/app/corpus`
- **Queue & Backup Pipelines:**
  - `npx tsx scripts/ingest-queue.ts` — Operational (`Waves 3–22 + USPVDB + HIFLD + EIA-860 + OSM + Topology/County Enrichments` ingested, `0` broken FKs, `0` out-of-bounds)
  - `npx tsx scripts/backup-db.ts` — Operational (`gzip` level 9, 5-backup retention; `data/backups/` & `data/geo/` gitignored to keep repo light)
- **Git / PR Status:** Direct push to `origin/main` blocked by sandbox policy (`HTTP 403` on `main`); feature branch `autonomous/phase-b-waves` pushed cleanly with PR #1 (`https://github.com/Planet9V/dt-texas/pull/1`).

### Backup Log

| Timestamp (UTC) | Backup File | Compressed / Raw | Canonical Rows | Broken FKs | Retention |
|---|---|---:|---:|---:|---|
| 2026-12-18 04:00:19 | `data/backups/texas_grid_backup_20261218_040019.json.gz` | 1,218.2 KB / 15,129.7 KB | 21,176 (10 tables) | 0 | 5 / 5 |
| 2026-12-18 03:47:23 | `data/backups/texas_grid_backup_20261218_034723.json.gz` | 1,215.8 KB / 15,120.5 KB | 21,166 (10 tables) | 0 | 4 / 5 |
| 2026-12-18 03:45:06 | `data/backups/texas_grid_backup_20261218_034506.json.gz` | 1,210.9 KB / 15,104.0 KB | 21,148 (10 tables) | 0 | 3 / 5 |
| 2026-12-18 03:43:35 | `data/backups/texas_grid_backup_20261218_034335.json.gz` | 1,208.8 KB / 15,096.3 KB | 21,140 (10 tables) | 0 | 2 / 5 |
| 2026-12-18 03:41:19 | `data/backups/texas_grid_backup_20261218_034119.json.gz` | 1,206.0 KB / 15,085.4 KB | 21,128 (10 tables) | 0 | 1 / 5 |
