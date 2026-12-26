# Afterglow

A private, 12-card Instagram activity recap by @the.suryaputraa. An independent project unaffiliated with Instagram or Meta.

## Use without a connection

Download public/Afterglow.html and open the saved file in a modern browser with JavaScript enabled. It needs no server. Alternatively open the HTTPS app and wait for “Offline files verified”. The worker answers with its built-in app files. A browser can evict it. Keep a local HTML copy for travel where supported.

1. Request an Instagram export in JSON format while online. Save all ZIP parts on the device.
2. Disconnect Wi-Fi and cellular data. Reopen the app and run Check this device offline.
3. Select ZIP parts or supported JSON files. Chat counts require a separate opt-in in the import panel before selecting files.
4. Review the data report, time zone and dates. Play the cards, check aliases and save only what you want.
5. Delete my data clears the current recap. Remove original and saved files separately.

## Development

Edit app.html, src and worker.js. Run `python3 verify.py --build` and commit generated outputs. Run `python3 verify.py` and `node test.mjs` (Node 24). Serve only public with `python3 -m http.server 8076 --bind 127.0.0.1 --directory public`. With Python Playwright and its Chromium installed, run `python3 smoke.py` in another terminal. The smoke test uses only synthetic data.

The static site uses no application backend or runtime dependencies. The /iphone/ path keeps existing bookmarks working. The historical recovery source is outside public and is not part of the web release. Earlier reports in docs refer to prior versions. See [current test evidence and release gates](STATUS.md).

## Verify a clean checkout

Use Node 24 and Python 3.12. In a development environment install Playwright with `python -m pip install playwright==1.62.0` and its browser with `python -m playwright install chromium`. Run `python check.py` with port 8076 free. Set AFTERGLOW_CHROME to an existing Chromium executable if necessary. No build tools are needed by visitors.

The headline counts recorded Reel views, including separate recorded rewatches. It does not claim to recover lifetime views. Missing watch history displays Unknown. See [processing and data handling](PRIVACY.md). The unsigned release inventory in public/release.json helps detect changes against a trusted checkout. It does not verify publisher identity.
