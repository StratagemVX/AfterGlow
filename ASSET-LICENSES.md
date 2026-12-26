# Asset & Rights Register

Jurisdiction focus: **India** (The Copyright Act, 1957) and global web distribution. This register is an engineering risk-control inventory, not legal advice or certification.

| Asset ID | Path | Creator / Rights Holder | Source / Revision | Licence / Basis | Targets | Status | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ag-src-app` | `app.html` | Project contributors (`@the.suryaputraa`) | Repo branch `feat/afterglow-release-hardening` | First-party project code (repo licence: unspecified; confirm before third-party reuse) | Hosted, `/iphone/`, Portable HTML, SW | `PENDING` | Confirm repository licence file and contributor rights assignment |
| `ag-src-parser` | `src/parser.js`, `src/worker-parser.js` | Project contributors | Repo | First-party code | Hosted, Worker, Portable HTML | `ORIGINAL` | Zero third-party runtime dependencies |
| `ag-src-model` | `src/model.js` | Project contributors | Repo | First-party code | Hosted, Portable HTML | `ORIGINAL` | Zero third-party runtime dependencies |
| `ag-src-motion` | `src/motion.js` | Project contributors | Repo | First-party code | Hosted, Portable HTML | `ORIGINAL` | Zero third-party runtime dependencies |
| `ag-src-sw` | `worker.js` | Project contributors | Repo | First-party code | Hosted, `/iphone/` | `ORIGINAL` | Serves immutable public assets only |
| `ag-icon-png` | `public/app.png`, `public/iphone/app.png` | Existing repo asset (`8da4022`) | Pre-existing in repo | Provenance not documented in repo | Manifest, Favicon, SW | `PENDING` | Confirm original authorship or replace before public promotion |
| `ag-fonts-sys` | System fonts (`Arial`, `monospace`) | OS / Browser | Platform runtime | Not embedded or redistributed | All HTML & Canvas | `VERIFIED PUBLIC DOMAIN` / OS | No font files shipped in bundle |
| `ag-demo-data` | Synthetic demo generator in `app.html` | Project contributors | Repo | Fictional synthetic records | All builds | `ORIGINAL` | Fictional handles only; marked `DEMO · SAMPLE DATA` |
| `ag-hist-android` | `recovery/android/` | Existing repo source (`199faac`) | Historical source | Not shipped in `public/` | Source history only | `PENDING` | Excluded from web build; no APK distributed |
| `ag-build-tools` | `verify.py`, `test.mjs`, `smoke.py` | Project contributors | Repo | Dev/CI only (not bundled) | CI / local verification | `ORIGINAL` | Uses Python stdlib, Node stdlib, Playwright |

## Trademark & Platform Reference Review
- **AfterGlow**: Name/logo clearance against official trademark registers (including India TM Registry and USPTO/EUIPO) is **PENDING** prior to commercial or broad public promotion.
- **Instagram / Meta / Reels**: Used descriptively only to indicate compatibility and the metric (`Total Reels Watched`). Disclaimer included on all public pages and portable build.
