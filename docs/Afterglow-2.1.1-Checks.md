# Afterglow 2.1.1 • Release checks

25 December 2026

**Physical-device status — unverified.** No Android handset or iPhone was accessible for installation, radio control or mobile operating system testing. These are build, network and browser checks. The Android APK cannot run on iOS. The iPhone edition is a Home Screen web app. No personal Instagram export was used.

- [Public website](https://afterglow-recap.karna-5610.chatgpt.site/)
- [Signed Android update](https://afterglow-recap.karna-5610.chatgpt.site/Afterglow-2.1.1.apk)
- [iPhone web app](https://afterglow-recap.karna-5610.chatgpt.site/iphone/)

## What changed

The updated app hides username initials and distinguishes creators with numbered aliases. Removing chat metadata preserves a valid custom date interval. The app rejects malformed record types and invalid zero timestamps. The public page explains the hosting boundary. The iPhone version includes an offline handler limited to its own app page, manifest and icon. Only the app assets are built into the offline handler. The imported ZIP, chat data and generated cards are never added to those assets.

## What was checked

| Check | Evidence |
|---|---|
| Original and updated APKs | Downloaded both versions without credentials. The new public file matches the signed build exactly. Android SDK verified APK Signature Schemes v2 and v3, the same signer as 2.1, package app.afterglow.offline, version code 22, Android API 26 minimum and API 35 target. No requested permissions, including INTERNET. |
| Public release | The homepage, APK, iPhone page, service worker, manifest and icon returned HTTP 200. The APK button started a download in Chrome. The live iPhone page reached Ready offline in Chrome. |
| Offline launch | Closed the preview server and reloaded the iPhone web edition in Chrome. The embedded ZIP, exclusions, duplicate detection, Reel recognition and 1080 × 1920 PNG tests passed. No phone radio was toggled. |
| Shared interface | 18 suite runs passed across Chromium, Firefox and WebKit on Linux. These used the updated standalone HTML with synthetic data. Chromium and Firefox used offline mode. WebKit blocked HTTP and HTTPS in the isolation suites. Networking was enabled in the observation tests. |
| Features | ZIP and raw JSON import, repeated and corrupt files, 13 public categories, chat filters, sender share, scoring and session boundaries, calendar file, date and time zones, 12 story cards, all seven detail views, playback, touch layouts, orientation, keyboard, individual and packed PNGs, clearing, name masking and cancellation. |
| Privacy | No page HTTP requests observed in the tested standalone recap flows. Empty browser storage checks at test end. Chat names and bodies excluded from tested image input. No forensic memory or device backup inspection. |
| Android-specific checks | Chromium loaded the exact bundled HTML with a simulated Android interface. ICS, PNG, share payload and 12-image ZIP outputs passed. An additional offline test verified same-initial names received separate aliases and custom dates survived chat removal. The actual Java interface and Android system dialogs were not executed. |

SHA-256 of the 53,805-byte release APK

`99659fcf2353ced56a09f8155f9d9e55bb50b99787e290e1eed0740d08e52cb6`

Signing certificate SHA-256

`f6676f672307278ca12bc1ab1689c05eb0331728377e988f5f02ad3fabec25ad`

## Outstanding physical checks on both phones

1. Android — install the signed update using a current system WebView. iPhone — open the iPhone URL in Safari, use Share → Add to Home Screen, enable Open as Web App if shown, and launch the new icon once online. Wait for Ready offline.
2. With files saved on local storage, enable aeroplane mode and disable Wi-Fi. Close the app completely, then reopen it. Run Check this device offline before selecting any sensitive export.
3. Run the demo. Check story playback, rotation, text size, accessibility, tap, hold, back navigation, each detail view and the private chat panel. Save and reopen a PNG, a 12-image ZIP and an ICS reminder locally.
4. Use an approved sample ZIP with known counts. Check file selection, multiple parts, an invalid file, date ranges, creator ranking and confirmed versus unclassified watches. Test chat opt-out first. Enable chat counting only if appropriate. Check the share preview and cancel before sending.
5. Verify deleting the recap, backgrounding, force closing, rebooting and reopening. Check platform screenshots and recent-app previews. Test low memory, low storage and cancellation. Check network activity after reconnecting using an authorized device monitor. An app cannot delete copies already saved or given to another app.

The website and Home Screen app can contact the host during initial setup and browser update checks. They do not have Android's no-INTERNET permission guarantee. Clearing site data or OS eviction can remove offline support. Hosting requests, keyboards, cloud file providers and recipients have their own privacy behavior. Keep chats disabled to avoid opening chat files. No independent security certification or full real-export compatibility claim is made.