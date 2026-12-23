# Sources and use

## Cartography

[Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) states: “All versions of Natural Earth raster + vector map data found on this website are in the public domain.”

`tools/atlas.py` projects the [land](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_land.geojson) and [state](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_1_states_provinces.geojson) layers to the same grid as the [shaded relief](https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip). Offshore lines are decorative contours at equal distances from shore. They do not represent ocean depth.

## Type

Geist and Geist Mono, copyright 2023 Vercel in collaboration with basement.studio. [SIL OFL 1.1](public/fonts/OFL.txt), clause 2: “Original or Modified Versions of the Font Software may be bundled, redistributed and/or sold with any software, provided that each copy contains the above copyright notice and this license.”

## Evidence and scoring

The case summaries are original descriptions of facts in the linked notices. `api/_lib/records.js` supplies dated source keys for the service rows, branch evidence and replay. The reader can open the original publication from each record. The [CISC overview](https://www.cisc.gov.au/legislation-regulation-and-compliance/soci-act-2018) lists the 11 SOCI sectors. The two additional industry filters sit outside that list.

`s16`, `w17`, `w18` and `w20` are the state-by-state bulletins for 16, 17, 18 and 20 December 2026. The forecast asks whether the next breakdown reports gaps in that region. From the second bulletin onward the model divides prior reports of gaps by total reports through the issue day. The unit is a region at a cutoff. These observations are correlated. `fy` links the Australian Food figures in Appendix Three. `public/data/cascade-mcp-receipts.json` holds the existing recorded runs separately from fresh direct miner readings.

## Software

`package-lock.json` pins the software inventory. The Vercel SDK and Playwright use Apache-2.0, section 2: “Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare Derivative Works of, publicly display, publicly perform, sublicense, and distribute the Work and such Derivative Works in Source or Object form.”

axe-core is used in tests under MPL-2.0 section 2.1(a), which permits the recipient to “use, reproduce, make available, modify, display, perform, distribute, and otherwise exploit its Contributions, either on an unmodified basis, with Modifications, or as part of a Larger Work”. Package notices remain in their distributions.
