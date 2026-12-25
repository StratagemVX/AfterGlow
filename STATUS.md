# AfterGlow release candidate

Baseline 8da4022. Current build 1c3f5dda17cf. Run python check.py for the repeatable suite. Local results use synthetic data with Node 24, Python 3.12, Playwright 1.62 and Chromium 133 on Linux. No production sign-off.

| Checks | Evidence and remaining work |
| --- | --- |
| B1–B2, O1–O4 | Cold Chromium process restart using the same profile passed for root and /iphone/. Local HTML passed disconnected. Two-tab replacement waited until both tabs closed. No physical reboot, mobile Home Screen, storage eviction or real deployment tests. |
| B3–B4, M1–M4 | Paused preview, 12-card keyboard progression, exact 1080 × 1920 PNG dimensions, ZIP validation and counter interpolation passed. Native sharing, frame budgets, visual parity across devices and interruption matrix still need verification. |
| B5, R2, D1 | 72 of 100 mixed views, event overlap, rewatches, unknown, URL markers, conflicting types, model zero and time zone boundary covered. Full statistics and historical schema coverage remain partial. |
| B6–B10, P1–P6 | Synthetic privacy, cancellation during ZIP generation, masked output, account conflict and clean storage checks passed in the tested cases. Network observations include static requests and exclude local blob URLs. No independent traffic capture, expiry or full OS restoration tests. |
| S1–S3, R1 | Rebuild, CSP hash checks, invalid ZIP and reduced cap fixtures passed. Real hosted header checks, signature, full memory and rollback exercises remain open. |
| A1, C1–C2 | Layout inspection and desktop Chromium checks only. Physical accessibility, human originality, asset provenance and name clearance remain open. |

Release decisions for privacy, security, motion, offline operation, Reel accuracy and rights all remain HOLD until required manual evidence and any outstanding regression cases are resolved. Use the preview with synthetic files. Confirm the served version matches public/release.json. Test iOS Safari, Android Chrome and installed shortcuts by preparing online, disabling cellular and Wi-Fi, restarting, reopening, importing, exporting, clearing and reconnecting. Check for unexpected traffic, restored data and real share cancellation. Record device, version, result and any blockers. Production promotion requires review.

The interface keeps a paper-coloured landing page, a dark data panel, short motion, system type, alias-first review and gestures with button alternatives. See ASSET-LICENSES.md and ORIGINALITY-REVIEW.md. Earlier docs under docs/ describe the baseline.
