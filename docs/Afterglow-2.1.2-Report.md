# Afterglow verification • 25 December 2026

[Public site](https://afterglow-recap.karna-5610.chatgpt.site/) · [iPhone web app](https://afterglow-recap.karna-5610.chatgpt.site/iphone/)

## Decision

Native verification remains incomplete. Use the standalone HTML for offline work on a compatible browser. Try the demo before importing anything private. The iPhone edition is a web app. The APK is Android only.

## Current public Android build

Afterglow Privacy 2.1.2, version code 24, installs over privacy build 23 with the same certificate. I verified the updated signature, manifest, Android installation, launch and recovery screen in aeroplane mode with Wi-Fi disabled, mobile data setting 0 and no default network. It contains the identical primary HTML asset. A native recovery dialog now discards the failed session and offers Retry, Close and Save offline HTML. I observed these controls through Android UI Automator after the renderer stopped. This change handles a renderer failure but does not solve the underlying Chromium failure in this software emulator. The dialog only offers to save the public HTML asset, which matched the original offline file byte for byte. The six instrumented Android checks below apply to the original APK and code 23. The latest code 24 recovery path was tested separately.

I tapped Save offline HTML in the Android recovery dialog and confirmed Save in the system document picker. The file written to Downloads matched the tested standalone HTML hash. Aeroplane mode remained enabled, Wi-Fi was disabled and no default network was active. Opening this saved copy in a separate Android browser remains unverified.

Public file SHA-256 for Afterglow-2.1.2-recovery.apk is a25a0272ac640122304f9398e2b593f384b0a83e5f6a813ab3ad4dbcd6406864. The desktop offline file hash is d2bb90ea809db0ba46ea08c6e51927b955b33f8575ed1d55570afbdd1fb12dd7.

## Android 15

I installed the signed v2.1.1 and v2.1.2 APKs on an Android 15 x86_64 AOSP emulator with WebView 124.0.6367.219. I used software CPU emulation and SwiftShader graphics. The OS timed out twice during startup, so I increased the emulator timeout multiplier and watchdog timeout. System UI and telephony also showed responsiveness errors. All tests used synthetic inputs.

The radio checks recorded aeroplane mode 1, Wi-Fi 0, mobile data setting 0 and no active default network. The phone service was unavailable for the mobile data command, so I set and checked the global value separately. Wi-Fi briefly changed settings during OS startup. I disabled it again and verified the final status. No cellular hardware or packet capture was available.

Both APKs passed the following checks during Android instrumentation.

- The package requests no permissions, including INTERNET.
- Aeroplane mode is enabled.
- Wi-Fi is off.
- The secure window flag is set. There was no separate physical screenshot test.
- The WebView restricts network and file access.
- Persistent WebView storage and cookie acceptance are disabled.

The original v2.1.1 instrumentation timed out twice waiting for WebView. In the first privacy build run, the Chromium renderer exited with SIGTRAP in libwebviewchromium.so before the recap appeared. The Android test harness timed out after five minutes waiting for a response. The logs do not establish the cause. A retry used a diagnostic WebView command line requesting JIT-less mode in the isolated emulator. That attempt also lost its renderer. The subsequent installation ended the diagnostic instrumentation. I removed the diagnostic flag before launching the recovery build.

## Browser results

All six browser suites passed on each of Chromium 143, WebKit 26.5 and Firefox 153 for both standalone versions. This is 36 suite runs. The evidence logs show the exact checks. These results apply to the HTML implementations. They do not establish native Android or iOS compatibility.

- Synthetic ZIP and JSON input, drag and drop, duplicates, partial records, malformed files, skipped media and CRC errors
- Date filtering, session boundaries, engagement calculations, missing values and confirmed Reel markers. The demo differentiates 2,841 confirmed Reels from 3,180 combined video and Reel views. It flags missing markers instead of assuming every video is a Reel.
- All 12 story cards, keyboard and touch navigation, reduced motion, gallery, selection, individual image saves, ZIP export and share payload with a stub. The archive check validated twelve 1080 × 1920 PNGs.
- Default chat exclusion, opt-in metadata, masking, exclusion of message text from cards, chat removal, deletion, browser storage and network checks. No personal Instagram export was used.
- The updated Chromium stress test handled 800,000 synthetic records plus an invalid item. This is a desktop test. Phone memory limits may be lower.
- In the separate Android HTML test, Chromium loaded the actual APK asset with an emulated native bridge. The test exercised local exports, a custom interval after chat erasure and distinct aliases. It did not open a system document picker.

## Offline web app and delivery

Chromium with a Pixel 7 profile and WebKit with an iPhone 15 profile registered the service worker, then reopened the iPhone web app in a new tab after the local server was shut down. Both passed privacy, demo, masking reset and deletion. The browser still reported online during this origin-shutdown test. Forced WebKit offline navigation had returned an internal error. The test does not demonstrate an iOS Home Screen cold launch. This Linux environment lacked macOS, Xcode and Apple’s iOS Simulator.

I checked both download buttons and horizontal fit in four browser profiles. Anonymous HTTP requests to the public site returned the original and new APKs. The new APK matched the signed file on Android and desktop requests. The host appends a script to served HTML. The content security policy pins the allowed app script by SHA-256. The desktop download button embeds the original standalone file to avoid host changes. The public page and downloads can expose ordinary request metadata to the host.

## Changes and limits

The Privacy & concerns dialog explains local processing, chat consent, saved copies, cloud providers, sharing and reporting a concern without sending private data. Changing the recap period restores username aliases. Deletion clears additional in-memory lookup data. Deleting an open session does not delete an original export, previous downloads or third-party copies.

The original Android signing key was unavailable after the workspace restart. Afterglow Privacy installs as app.afterglow.privacy alongside app.afterglow.offline. It cannot update the original app in place. Both APK signatures verified. The earlier privacy build 23 APK SHA-256 is 421afcca8cf6179f454e89fa0b9e0bb8e0163bbde24daf8c0c77f3aad32d2513.

Native Instagram import picking, delivery of recap images and ZIPs, share recipient access and expiry, calendar integration, low-memory recovery, accessibility with assistive technologies and physical device behaviour remain unverified. No safety certification or guarantee against all data leakage follows from these tests.
