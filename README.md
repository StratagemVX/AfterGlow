# AfterGlow

An independent, offline-first Instagram recap by `@the.suryaputraa`. **Total Reels Watched** is the primary headline and first result of every recap — counting only confirmed recorded Reel views locally in your browser. No login, no uploads, no analytics, no backend.

> **Disclaimer**: AfterGlow is an independent tool for analysing your own Instagram export. It is not affiliated with or endorsed by Instagram or Meta.

## Build & Verify (Clean Checkout)

```bash
python verify.py --build   # Regenerate deterministic LF-normalized outputs & release-manifest.json
python verify.py           # Verify artifacts, CSP SHA-256 script hashes, and zero APK policy
node test.mjs              # Run unit, privacy, Section 6A, clock, SW, and manifest tests
python smoke.py            # Run Playwright Chromium online, cold-offline restart, and file:// tests
```

## Public Routes & Artifacts

- `public/index.html` — Hosted web app (requires HTTPS or `localhost` for service worker offline prep).
- `public/Afterglow.html` — Standalone portable HTML file (opens directly via `file://` with no server or network).
- `public/export/`, `public/privacy/`, `public/security/`, `public/methods/`, `public/faq/` — Static documentation routes.
- `public/iphone/` — Legacy iPhone PWA scope compatibility.
- `release-manifest.json` — Deterministic SHA-256 manifest (**unsigned**).

## Documentation

- [STATUS.md](STATUS.md) · [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md) · [THREAT-MODEL.md](THREAT-MODEL.md)
- [PRIVACY.md](PRIVACY.md) · [SECURITY.md](SECURITY.md)
- [ASSET-LICENSES.md](ASSET-LICENSES.md) · [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) · [ORIGINALITY-REVIEW.md](ORIGINALITY-REVIEW.md)
