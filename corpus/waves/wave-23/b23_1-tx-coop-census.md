# 23.1 — Complete Census of Texas Electric Distribution Cooperatives, Households & Territory Makeup

## Executive Summary
Texas hosts the largest electric cooperative network in the United States: **91 distribution cooperative organizations** and **10 Generation & Transmission (G&T) cooperatives** united under **Texas Electric Cooperatives (TEC)**, spanning roughly **76% of Texas landmass** and serving **2,808,500 residential households** (**3,334,550 total active meters**) across **428,980 miles of distribution lines**.

## Structural Territory Segments
1. **High-Growth Exurban Boom Co-ops**: Pedernales (PEC, 425k meters), CoServ (326k), Tri-County Azle (138.5k), Bluebonnet (132k), United (112.5k), GVEC (102k), Farmers (81.5k), Trinity Valley (78.8k), Grayson-Collin (76.5k), and Mid-South Synergy (44.8k) absorb the fastest residential and commercial growth rings surrounding Austin, DFW, San Antonio, and Houston.
2. **Permian & Eagle Ford Oilfield Industrial Co-ops**: Rio Grande EC (40,000+ sq mi, largest geographic co-op in the contiguous U.S.), Lyntegar EC, Medina EC, Karnes EC, Concho Valley EC, Big Country EC, and Southwest Texas EC energize electric drilling rigs, SWD saltwater disposal, and critical gas compression stations.
3. **Coastal & Rio Grande Valley Growth Co-ops**: Magic Valley EC (146.5k meters), Nueces EC (sole Texas Ch. 41 retail opt-in co-op), Victoria EC, Jackson EC, and San Patricio EC manage high-wind coastal poles and LNG/aerospace corridors.
4. **Panhandle Wind & Ogallala Irrigation Co-ops (SPP/Dual-RTO)**: South Plains EC, Deaf Smith EC, Lamb County EC, Bailey County EC, Lighthouse EC, Swisher EC, North Plains EC, Greenbelt EC, and Rita Blanca EC pair agricultural pivot irrigation demand response with GSEC's $900M+ USDA New ERA clean energy portfolio.
5. **Piney Woods & East Texas Co-ops (MISO/SPP/Dual-RTO)**: Sam Houston EC, Upshur Rural EC, Deep East Texas EC, Wood County EC, Bowie-Cass EC, Jasper-Newton EC, Rusk County EC, and Cherokee County EC manage heavy timber vegetation corridors and multi-RTO seams.

## Data Hygiene & Reconciliation
Wave 23 resolved prior HIFLD missing headquarters fields (`Not Available, TX` corrected to **Corinth, TX** for CoServ/Denton County EC and **Brackettville, TX** for Rio Grande EC) and deduplicated overlapping seed/HIFLD territory rows while maintaining 0 broken foreign keys.
