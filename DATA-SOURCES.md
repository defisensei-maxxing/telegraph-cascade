# Sources and use

## Intelligence

Cascade does not hold its own intelligence. Each finding comes from a Telegraph miner answer or a public source named on the finding, with its publication date. The miners, their builders and the intents used are listed in the README and returned by `GET /api/cascade` and the MCP tool `cascade_capabilities`. Answers are written by third-party miners and keep their publishers' terms; Cascade quotes short passages with a link to the original.

| Source | Used for | Notes |
|---|---|---|
| Organisation notices and ASX announcements | Confirmed effects, figures, affected areas | Read in full by an extraction miner. ASX announcement data is used on the basis stated by the announcements miner's builder. |
| Osuwon Footing link list and public DNS | Documented relationships, shared providers, outage simulation | A link shows a relationship, not that a disruption passes along it. |
| Spillway spending records | Displaced demand | Confirmed, estimated and unknown kept apart. |
| Headline and article search | Leads | A lead is checked against the company's own disclosure before anything is drawn. |
| ASX listed companies directory (`api/_lib/asx-companies.json`) | Matching names in text to ASX codes, industry group and size | From `asx.api.markitdigital.com`, fetched 24 December 2026. |
| AEMO market notices, through the Australian Grid Supply Events endpoint | Footprint power grid route | Region-wide. AEMO does not say which sites lost power. Credited to the Australian Energy Market Operator (AEMO). |
| Wikidata (`api/_lib/places.json`) | Headquarters for map placement | Reviewed entries; CC0. A headquarters is not evidence of where an effect occurred. |
| Public daily closes (Yahoo Finance chart API) | Investor reaction relative to the S&P/ASX 200 | Interim until a Telegraph miner serves ASX history; labelled "not via Telegraph". |
| CISA KEV, ASX quotes, Telegraph devnode | Live telemetry | As before. |

## Cartography

[Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) states: "All versions of Natural Earth raster + vector map data found on this website are in the public domain."

`tools/atlas.py` projects the [land](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_land.geojson) and [state](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_1_states_provinces.geojson) layers to the same grid as the [shaded relief](https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip). Offshore lines are decorative contours.

## Type

Geist and Geist Mono, copyright 2023 Vercel in collaboration with basement.studio, under the [SIL OFL 1.1](public/fonts/OFL.txt).

## Evidence and scoring

The case summaries are original descriptions of facts in the linked notices. `api/_lib/records.js` supplies dated source keys for the case files, replay and the regional forecast. The [CISC overview](https://www.cisc.gov.au/legislation-regulation-and-compliance/soci-act-2018) lists the 11 SOCI sectors.

The regional forecast asks whether the next Woolworths state bulletin reports gaps in each state; the estimate is the share of earlier bulletins reporting gaps there. Brier scores cover resolved forecasts only. Detonate timing uses the days between the first notice and each dependant's first disclosure in saved cascades; these are reference observations, not scored forecasts.

## Software

`package-lock.json` pins the software inventory: `@noble/curves` and `@noble/hashes` (MIT) for EIP-191 signing, `@vercel/blob` and Playwright (Apache-2.0), axe-core (MPL-2.0, tests only).
