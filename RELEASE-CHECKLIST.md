# AfterGlow Release Checklist & Traceability Table

- **Working branch**: `feat/afterglow-release-hardening` (based on `origin/offline-recap` `8da4022`)
- **Build command**: `python verify.py --build && python verify.py`
- **Test commands**: `node test.mjs`, `python smoke.py`
- **Release manifest**: `release-manifest.json` (**unsigned** — same-host checksums cannot prove publisher identity)

## Branch Findings (B1–B10)

| ID | Status | Source Fix | Verification |
| :--- | :--- | :--- | :--- |
| **B1** | **PASS** | Separate `Local file opened`, `Offline files verified`, `Self-test passed` pills; immediate reset on `controllerchange`; 5s timeout; stale reply rejection (`app.html`) | `smoke.py`, manual review |
| **B2** | **PASS** | Removed automatic `skipWaiting()` / `clients.claim()` from `worker.js`; explicit `apply-update` message between sessions; atomic inventory | `test.mjs` (both `/` & `/iphone/` scopes) |
| **B3** | **PASS** | Pre-renders reviewed PNG (`prepareShareFile`); explicit `Share card` never silently falls back to download on error/cancel/denial | `app.html` code review (physical share sheet `NOT TESTED`) |
| **B4** | **PASS** | Single monotonic `AgPlaybackClock` (`src/motion.js`) with simultaneous `pauseReasons` Set driving progress, counter, and advancement | `test.mjs` |
| **B5** | **PASS** | Oldest save scoped to selected period; personality distinguishes `Reels Regular` (confirmed Reels) from `Video Regular` (`src/model.js`) | `test.mjs` |
| **B6** | **PASS** | `smoke.py` captures all requests from before first navigation and performs persistent-profile cold browser restart while offline | `smoke.py` |
| **B7** | **PASS** | Dedicated terminable `parser.worker.js` with versioned messages & `jobId` isolation + cooperative yielded fallback for `file://` | `app.html`, `src/worker-parser.js` |
| **B8** | **PASS** | Separate `publicStats`/`privateStats`, separate `publicEvents`/`privateEvents`; chat errors/dates never alter public cards or period list | `test.mjs`, `smoke.py` |
| **B9** | **PASS** | Removed filename handle inference; explicit optional exclude input; account identifier conflict detection | `test.mjs` |
| **B10** | **PASS** | Non-inert sticky `exportBar` keeps `Cancel export` and `Delete my data` reachable; `session`-guarded `finally` block | `app.html` code review |

## Acceptance Test IDs

| Test ID | Status | Evidence / Notes |
| :--- | :--- | :--- |
| **P1** Online privacy | **PASS** (Chromium) | Zero external requests captured from before navigation in `smoke.py` |
| **P2** Local storage | **PARTIAL** | App writes no personal data to storage/cookies; full cross-browser storage diff still pending |
| **P3** Clear & isolation | **PASS** (Chromium) | `Delete my data` clears DOM & state without reload; two-tab & forced-exit tests pending |
| **P4** Consent | **PASS** | Chats off by default, mask on by default, explicit reveal confirm, no silent share download |
| **P5** Account boundaries | **PASS** (unit) | Conflict detection stops merge; malformed chat isolated from public model in `test.mjs` |
| **P6** Interrupted lifecycle | **PARTIAL** | Quick-hide, `visibilitychange` conceal, `@media print` neutral page, idle auto-clear implemented; OS force-exit manual |
| **S1** Input resilience | **PASS** (unit) | Strict allowlists, caps, pre-decompression chat rejection, Reel URL validation in `test.mjs` |
| **S2** Delivered build | **PASS** (local) | `verify.py` verifies CSP script hashes, `connect-src 'none'`, zero APKs; live preview header check pending deployment |
| **S3** Release integrity | **PARTIAL** | Deterministic LF build & `release-manifest.json` verified on Windows; second-OS rebuild & signing pending |
| **O1** Warm offline | **PASS** (Chromium) | `smoke.py` |
| **O2** Cold offline | **PARTIAL** | Passed persistent-profile Chromium restart; **physical iOS Safari & Android Chrome NOT TESTED** |
| **O3** Recovery | **PASS** (unit/code) | Timeout, mismatch, `removeOffline`, no auto-skipWaiting |
| **O4** Reboot & scope | **NOT TESTED** | Requires physical device OS reboot with radios disabled |
| **M1** Motion | **PARTIAL** | Monotonic clock & pause tested; physical 60/120 Hz trace pending |
| **M2** Export parity | **PASS** (Chromium) | 12 valid `1080×1920` PNGs exported via ZIP in `smoke.py` |
| **M3** Timeline & safety | **PARTIAL** | Unit-tested controllable clock; WCAG 2.3.1 automated flash check pending |
| **M4** Counter integrity | **PASS** (unit) | Targets `0`, `1`, `999`, `1,000`, `12,345,678`, `Unknown`, reduced motion tested in `test.mjs` |
| **D1** Correctness | **PASS** (unit) | Oct 22–Dec 4 = 44 inclusive days, UTC vs LA boundary, selected-period oldest save |
| **R1** Reliability | **NOT TESTED** | 10-session memory/leak profile pending |
| **R2** Headline accuracy | **PASS** (unit + Chromium) | All Section 6A fixtures passed in `test.mjs` and `smoke.py` |
| **A1** Accessibility | **PARTIAL** | Semantic controls, focus-visible, `aria-live`, single announcement; VoiceOver/TalkBack manual pending |
| **C1** Rights inventory | **HOLD** | `ASSET-LICENSES.md` created; `ag-icon-png` provenance & repo licence `PENDING` |
| **C2** Independent design | **HOLD** | `ORIGINALITY-REVIEW.md` created; supplied `.mp4` video could not be read; human sign-off required |

## Six Explicit Release Gates
1. **Privacy**: **PASS** (local automated evidence; physical device + extension disclaimers documented)
2. **Security**: **PASS** (static CSP/worker/limits verified; live host header verification pending preview deploy)
3. **Motion**: **HOLD** (monotonic clock verified; physical phone frame trace & flash audit pending)
4. **Offline operation**: **HOLD** (Chromium restart & `file://` passed; physical iOS Safari & Android Chrome cold offline pending)
5. **Reel-count accuracy**: **PASS** (all Section 6A fixtures pass; single immutable model)
6. **Rights review**: **HOLD** (icon provenance, repo licence, trademark check, and human originality sign-off pending)

## Overall Recommendation: **HOLD (review branch only)**
Safe for review on `feat/afterglow-release-hardening`. Do **not** promote to production until physical iOS/Android offline verification, live preview header checks, and pending rights/licence items are closed.
