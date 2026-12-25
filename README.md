# AfterGlow 2.1.2

An offline Instagram recap by @the.suryaputraa. Import an Instagram JSON export or ZIP locally, review confirmed Reel views and activity, and save or share selected cards. Chats are opt-in. Never attach account exports, signing material or private screenshots to issues.

## Use the app

- Open [the website](https://afterglow-recap.karna-5610.chatgpt.site/) or download [the standalone HTML](public/Afterglow-2.1.2.html) and open it in a browser. Try the demo first.
- For iPhone, open the website’s iPhone link in Safari online, wait for offline readiness and add it to the Home Screen.
- [Android Privacy edition](public/Afterglow-2.1.2-recovery.apk) is a separate install from 2.1.1. The Android 15 emulator encountered a WebView crash. The recovery screen lets you save the offline HTML. Full native verification is incomplete. See the [test report](docs/Afterglow-2.1.2-Report.md).

## Run and verify

Run `python3 verify.py` to check release integrity. Serve only the public folder with `python3 -m http.server 8080 --bind 127.0.0.1 --directory public`. The iPhone service worker requires HTTPS or localhost. Vercel serves public as static files without a backend.

## Build Android

Use Linux, Java, Android platform 35, Build Tools 35, ECJ 3.38.0 and zip. Set SDK to the directory with ecj-3.38.0.jar, JAR to android.jar and TOOLS to the build tools folder. Provide KEYSTORE and PASS securely in the environment. Run `cd recovery && bash build.sh`. Your signing certificate must match the installed app for an in-place update. Never commit keys or passwords.
