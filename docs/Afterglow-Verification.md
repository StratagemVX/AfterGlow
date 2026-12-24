# Afterglow 2.1 • Verification record

25 December 2026 · Standalone HTML · Tested using synthetic data only

**Scope.** The tests ran against the local HTML file using three Linux browser engines. The desktop profiles used browser automation, and the phone profiles used touch input and small viewports. No physical Android or iOS hardware, personal Instagram archive, Instagram credentials or production account was involved.

## What changed since v2

- Added a local device check. It reads an embedded compressed test archive, recognizes a Reel, removes a repeat, skips a chat and media, and creates a 1080 × 1920 PNG in memory. It displays the browser’s connection indicator. It never switches radios or contacts a server.
- Added illustrated Android, iPhone and web steps. These are original interface illustrations. Instagram’s exact screens and labels can differ.
- Added **Erase chat data now**. This removes chat rows and identity choices while preserving the remaining recap. The original ZIP and existing downloads stay on disk. The existing include switch only filters the view.
- Reworked duplication checks to handle reordered JSON keys and overlapping message chunks. Repeated chat metadata uses thread, sender and millisecond. Two genuinely distinct messages with identical metadata can merge. An identical video event can also merge. Changes to metadata can make an overlapping event look distinct.
- Added checks on directory offsets, filenames, local versus central ZIP metadata, encryption flags and bounded output. Added specific guidance for browsers missing raw deflate support. Sensitive directories are skipped before reading matching files.
- Made local date extraction independent of formatted punctuation, retained a chosen year where possible, and improved progress reporting during large public imports.
- Fixed WebKit cleanup after a page exit, landscape controls and share filename consistency. Released large rendering canvases after PNG creation.

## Test coverage

| Test area | Checks | Outcome |
|---|---|---|
| Browser engines | Chromium 143.0.7499.0, Firefox 153.0 and WebKit 26.5 | Passed in headless Linux |
| Offline cold start | Local file with Playwright offline mode before navigation | Passed in Chromium and Firefox |
| WebKit network isolation | HTTP and HTTPS intercepted and blocked before opening the local file | Passed. The offline switch itself also prevented a minimal plain file from opening, so the WebKit result is a different test |
| Phone layout | 320 × 640, 390 × 844, 375 × 667 and 844 × 390 landscape | Automated touch, viewport and overflow checks. Firefox used a touch viewport without mobile browser emulation |
| Desktop layout | 1440 × 900 and 1366 × 768 | Playback, data checks and controls exercised |
| Walkthrough | Three device guides, six steps, previous, show all, ICS with alarm, Google URL | Passed. No external calendar action performed |
| Input | ZIP with stored or compressed entries, multiple ZIPs, raw JSON, synthetic drop, unknown files, invalid JSON, broken archive and CRC mismatch | Passed |
| Data coverage | All 13 public categories plus optional messages, dates, custom range, time-zone shift, username detection and exclusion | Passed for constructed fixtures |
| Reels | Dedicated markers and links, repeated views, generic video counts and unknown result | Passed. No extrapolated lifetime count |
| Calculations | Known five-interaction sum, seven-point account, three-day streak, ten-view scroll, 5-minute gap boundary, 10-minute session boundary and overnight window | Passed for selected inputs |
| Interactions | All 12 story positions, direct card opening, replay, timed advance, pause, tap, pointer swipe, hold, arrow keys, Escape and reduced motion | Passed. Swipe and hold used pointer simulation |
| Reports | Overview, months, creators, hours, watch history, sources and private chat view | All seven views opened and populated in the demo |
| Exports | Full ZIP member integrity, dimensions of all 12 images, one-card pack, empty selection, individual PNG and share fallback | Passed. Share API payload verified with a local stub, no delivery to an external app |
| Privacy | Chat import disabled, opted-in one-to-one extraction, group exclusion, nested timestamps, 50% sender share, private data removal and name reveal cancellation | Passed. Assertions include data supplied to cards, not forensic inspection of every output pixel |
| Networking and storage | Recorded browser page requests during local processing, repeated core workflow with networking enabled, inspected cookies, local storage, session storage and IndexedDB at end | Zero observed page HTTP requests, no entries found in the tested end state |
| Security controls | Bundled script hash, restrictive CSP directives, skipped sensitive paths, filtered invalid handles and corrupt ZIP rejection | Functional checks and source review. No independent security certification |
| Capacity | Chromium on the test host at a 390 px viewport, 800,000 simple timestamp rows followed by one over-limit entry | 5.9 s to import, 6.8 s through opening the story. The extra entry was skipped and partial results shown |

## Remaining limits

1. An actual phone’s file provider, installed browser, operating-system sharing and aeroplane mode require a physical-device run. WebKit on Linux is not iPhone Safari. A preview app may disable JavaScript. Use a full browser when possible.
2. No real Instagram archive was supplied. Unseen, translated or changed export formats and the original app’s unpublished formulas remain unverified. Reels lacking reliable identifiers remain unclassified. Recorded watches are not proof of completion.
3. Large JSON parsing, sorting and chart preparation still use memory on the main thread. The stress fixture contained small records. It does not validate every archive size, ZIP64 variant, mobile memory limit or interrupted download. Size limits and partial-result warnings reduce risk.
4. Chat import decompresses and decodes the selected chat file in memory. The metadata reader skips message bodies. Keep chats disabled to avoid opening those files. The app cannot erase source files, operating-system previews, downloads, browser history or copies sent to another app.
5. Calendar integration and sharing cross the local boundary only when requested. Live account actions, system chooser delivery and external security certification remain outside these tests.

## Physical-device check

Save the app and a copy of your data locally. Enable aeroplane mode, turn Wi-Fi off, then reopen the HTML from local storage. Expand **Check this device offline** and choose **Run device check**. Try the demo, rotate the phone and save one PNG. Verify the saved image opens with the network still disabled. Only then select a personal ZIP if desired. Keep chats off for the most private run.

The test archive includes source, synthetic fixtures generated by the tests, setup instructions and run logs. The tested HTML has SHA-256 digest `bc1fc6616d45bd10822bac4c44bef0a204f4fe3a2aeb8f61a188fe263767dbb5`.