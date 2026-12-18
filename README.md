# Texas Energy Digital Twin (`Planet9V/dt-texas`)

A local-first geospatial digital twin, 10-table canonical SQLite research corpus, and automated every-2-hours deep research intelligence platform for the **Texas electricity generation, transmission, distribution, DER/VPP, Smart Meter Texas, and hyperscale AI data center ecosystem**.

Inspired by lessons learned from **Amsterdam GVB Twin (`Planet9V/dt-ams`)**, upgraded for state-scale Texas energy topology (695,662 km² across ERCOT + SPP/MISO/WECC border seams).

---

## Key Upgrades Over `dt-ams`
1. **Local SQLite Canonical Store (`data/texas_grid.db` via Node 22 `node:sqlite`)** instead of monolithic static JSON bundles — supports thousands of geographic fixed assets with enforced `PRAGMA foreign_keys = ON` (`0 broken FKs`) and deterministic gap analysis.
2. **Automated Every-2-Hours Wave Collector (`scripts/run-wave.ts`)** — progressively executes Waves 1–12 across 12 Texas energy domains, writes structured Markdown dossiers (`corpus/waves/wave-XX/*.md`), validates Texas bounding-box coordinates, audits foreign keys, and refreshes GeoJSON + Google Earth KML automatically.
3. **Direct Live Public-API Collectors (`scripts/collectors/`)** — pulls verified Texas wind turbines (`USGS USWTDB`), 345 kV substations (`OpenStreetMap Overpass`), live ERCOT/NOAA telemetry, and Google Maps Static Satellite / Street View / Solar API / Photorealistic 3D Tiles.
4. **Texas Grid Resilience & Simulation Lab** — tests Hyperscale/AI Data Center load surges (+GW), Large Flexible Load curtailment (CLR/4CP), Smart Meter Texas DER/VPP demand response, grid-scale BESS peak shaving, and historical stress regimes (Winter Storm Uri 2021, Summer 2023 Heat Dome, 7 PM Sunset Net-Load Ramp, Hurricane Beryl 2024).

---

## Quick Start (Docker Containerized Presentation)

All web presentation and API services run inside Docker containers (`dt-texas-web`) with bind-mounted `data/` and `corpus/` volumes so every-2-hours research waves appear live in the UI with zero rebuilds:

```bash
docker compose up -d --build   # Build & start containerized web UI + SQLite API on port 3040
docker compose ps              # Check container healthcheck status
docker compose logs -f         # Stream container logs
```

### Local Corpus & Collector CLI (or run inside the container via `docker compose exec dt-texas-web ...`)

```bash
npm run db:init        # Initialize 10-table SQLite DB, Wave 1-2 baseline & 40-branch Wave 1-12 plan
npm run wave:export    # Export data/geo/texas_assets.geojson, texas_corridors.geojson & texas_energy_twin.kml
```

## Automated Research & Live Collectors

```bash
npm run wave:status             # Inspect KPIs, broken FKs, lowest-coverage domains & next queued branches
npm run wave:ingest <file.json> # Validate & ingest a completed wave package with 0-broken-FK check
npm run collect:usgs            # Pull live Texas wind farms from USGS USWTDB REST API
npm run collect:osm             # Pull live Texas 345 kV substations from OpenStreetMap Overpass
npm run collect:google          # Cache Google Maps Satellite / Street View (when keyed) & refresh KML
```

## Optional API Keys (`.env`)
Copy `.env.example` to `.env` to enable live Google Maps 3D Tiles, Street View, Solar API, and EIA API v2:
- `VITE_GOOGLE_MAPS_API_KEY` / `GOOGLE_MAPS_API_KEY`
- `EIA_API_KEY`
- `GEMINI_API_KEY`
