# Data handling

AfterGlow needs no account. The hosted site serves static files. Its host can observe normal page and update requests. Use the standalone HTML and locally downloaded exports to disconnect before selection. Extensions, cloud file providers and OS sync are outside the app’s control.

| Data | Purpose | Lifetime and destination |
| --- | --- | --- |
| Selected files | Validate ZIP and JSON structure, exclude unrelated content and reconcile records | Temporary local reader, with bounded local fallback. No uploads. |
| Public activity | Count actions, match watch records and rank creators | Tab memory. Only reviewed card images can be shared or saved. |
| Optional chat metadata | One-to-one private counts | Off by default. Opting in decodes the full message JSON temporarily. Only participant names, sender, synthetic thread label and timestamps enter the private model. Erase separately or clear the session. |
| Application files | Offline reopening | The service worker contains built-in files. Remove site data to remove offline access. |
| Generated images | Local review, download or explicit native sharing | Temporary previews. Other applications and previously saved files are outside session deletion. |

The reader recognises watch-history filename families in src/parser.js. Arrays and top-level arrays in objects are supported. Timestamps use seconds, milliseconds or supported date strings. Reel evidence includes dedicated watch files, Reel or Clips markers and validated Reel paths on watch events. Generic videos alone are insufficient. A view-event identifier takes precedence. Fallback matching uses media plus time or identical rows. Ambiguity can undercount or overcount. Observed dates do not imply continuous coverage.

Hide covers the current session. An optional inactivity timer clears it after five minutes. Delete my data clears this tab and cancels outstanding work. Clear other tabs separately. This cannot guarantee physical erasure from device memory or undo an OS handoff. Do not send real exports to the maintainer.
