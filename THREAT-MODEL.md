# AfterGlow Threat Model & Data Inventory

## Scope & Architecture
AfterGlow is a static, zero-backend web application and self-contained portable HTML file. All Instagram export parsing, aggregation, rendering, and PNG/ZIP generation run strictly in the user's browser session. No server accepts exports, and no runtime analytics, telemetry, fonts, CDNs, or third-party scripts are loaded.

## Trust Boundaries
1. **Static Host -> Browser**: Host may observe ordinary HTTP requests and IP addresses for public assets. Host must not inject scripts or preview toolbars. CSP enforces `connect-src 'none'` on documents and parser workers.
2. **User File -> Parser Worker**: Imported ZIP/JSON files are treated as untrusted. Allowed paths/categories are strictly allowlisted; media and unapproved files are skipped before decoding.
3. **Public Model -> Renderer / Exporter**: The story renderer, PNG encoder, and ZIP writer receive only an immutable public-only model built from an explicit field allowlist. Private chat structures cannot enter this boundary.
4. **Browser -> OS / External Apps**: User-initiated Save/Share hands rendered PNG/ZIP or `.ics` files to the OS. Once handed off, AfterGlow cannot revoke or control syncing, screenshots, or recipient access.

## Key Threats & Mitigations

| Threat | Mitigation | Residual Risk |
| :--- | :--- | :--- |
| Accidental upload or telemetry | `connect-src 'none'` CSP, zero runtime dependencies, zero backend endpoints, automated network monitoring (`P1`) | Compromised browser extensions or host-level MITM can alter served HTML before CSP runs |
| Shared-device leakage / tab restore | No cookies, `localStorage`, `sessionStorage`, or IndexedDB used for personal data; `Delete my data` works without reload; quick-hide & background concealment; neutral print CSS | JS cannot guarantee forensic zeroing of freed heap memory; OS snapshots/screenshots remain outside app control |
| Malformed / hostile ZIP or JSON | Signature, local/central header match, CRC-32, compression, encryption, path-traversal, byte, entry, nesting, and row caps; terminable worker | Extreme exports can still pressure low-RAM mobile browsers before hitting caps |
| Private chat leaking into public output | Chats off by default; message entries rejected before decompression when off; separate diagnostics (`privateStats` vs `publicStats`), separate date coverage, separate model; session-local thread IDs | When opted in, raw chat bytes pass through the local reader briefly before message bodies are discarded |
| Mixing two people's exports | Explicit account conflict detection (stops merge when identifiers disagree); no filename handle inference; ownership-unverified prompt when absent | If two exports contain no explicit account identifier, ownership cannot be proven automatically |
| Stale or broken service worker | Atomic build versioning, no forced `skipWaiting()`/`clients.claim()` during active sessions, explicit user-triggered update, 5s timeout & stale-reply rejection | Browser may evict cached site storage while offline; portable HTML is provided as backup |
| Unintended share / download | Pre-rendered file bound to session + mask version; explicit Share action; never silently falls back to download on error/denial/cancel | OS share destination receives the chosen PNG permanently |
| Compromised release artifact | Deterministic LF-normalized build (`verify.py`), `release-manifest.json` with SHA-256 hashes, independent signing recommended | Unsigned releases cannot prove publisher identity from same-host checksums alone |

## Data Inventory

| Field | Source | Purpose | Readers | Lifetime | Reaches Card? | How Cleared |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Public activity timestamps | Allowlisted public JSONs | Period filtering, streaks, peak hour, sessions | Parser, Model | Session memory | Aggregated only | `Delete my data` / tab close |
| Public creator handles | Allowlisted public JSONs | Inner circle, saves, Reels rankings | Model (masked by default) | Session memory | Aliased (`Creator N`) unless user explicitly reveals | `Delete my data` / re-mask on new session |
| Watch history Reel markers | Watch history JSONs | `Total Reels Watched` classification | Parser, Model | Session memory | Confirmed count & monthly segments | `Delete my data` / tab close |
| Private chat metadata (`sender_name`, `timestamp_ms`, participant names) | `messages/inbox/*/message_*.json` (opt-in only) | One-to-one private counts | Private model, `Explore` → `Private chats` only | Session memory | **Never** | `Erase chat data now` or `Delete my data` |
| Private chat message bodies | Raw chat ZIP entry (opt-in only) | Skipped during token walk | Local reader only (discarded immediately) | Transient | **Never** | Discarded after scan; GC-managed |
| Raw ZIP filenames / paths | Selected `File` objects | Allowlist check only | Parser only | Transient | **Never** | Never stored in model/DOM |
| Rendered PNG blobs / ZIP | Public-only model | Preview, Save, explicit Share | Gallery, Downloader | Transient / revoked | User-selected output | `URL.revokeObjectURL` + session invalidation |

## Incident Response (Faulty / Compromised Release)
1. Freeze distribution and disable preview/production promotion.
2. Identify affected `BUILD_ID` / commit SHA and revert to the last verified release manifest.
3. Keep updated service worker migration tested so clients replace faulty assets between sessions without losing open data.
4. Publish plain-language removal steps for browser site data and offline HTML copies (no silent kill switch or telemetry).
5. Report concerns privately via the repository's private security reporting route — **never attach personal Instagram exports or screenshots**.
