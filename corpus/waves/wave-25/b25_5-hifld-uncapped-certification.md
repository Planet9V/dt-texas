# 25.5 — Uncapped HIFLD Named Substations, Regional Feeders & Full Grid QA Certification

## Removing Previous Topology Ceilings
Wave 17 capped extracted substations at 1,400 and regional corridors at 2,200. Wave 25 lifted those limits to ingest **+1200 additional named Texas 69–345 kV substations** and **+754 additional multi-vertex 69–230 kV transmission feeders** directly from HIFLD into SQLite and `texas_corridors_detailed.geojson`, while enforcing strict Texas WGS84 polygon containment and 0 broken foreign keys.
