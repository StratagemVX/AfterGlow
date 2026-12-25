# Web release review

Scope covers the project at 199faac, the visible reference page at https://insta-wrappped.vercel.app/ and the supplied motion reference. No private exports or third-party security tests were used.

| Area | Baseline and reference | Web release |
| --- | --- | --- |
| Offline use | The original web entry offered a separate iPhone path and APK. The video shows disconnecting after loading. | A version check on the active worker covers the main page and legacy path. A standalone HTML copy needs no host. |
| Privacy | The reference discloses anonymous usage statistics. The project already processes locally. | No analytics, external calendar link, login, network data API or app database. The static host still handles page and update requests. |
| Motion | The video shows a gift opening, rotating cards and guided export steps. | Original CSS ribbon, orbital artwork, swipeable samples, highlighted six-step guide and tap or swipe story transitions. No copied frames, audio, logos or third-party code added. |
| Activity | The reference distinguishes estimates and measured activity. | Existing 12-card calculations retained. Combined video history alone cannot establish a Reel count. |

## Privacy and reliability findings

- High user impact. The prior APK had a documented WebView crash. Removed the binary, headers and entry points from the current web release. Earlier Git history and installed copies remain.
- High user impact. Reloading to clear data depended on page availability. In-memory reset now clears selections, timestamps, identifiers, canvas and gallery. Pending image downloads check session identity. JavaScript cannot guarantee physical memory erasure.
- Medium. A hidden file control could be used to start a second import when an existing session was visible. The importer now checks page state and limits part count. Cancellation is cooperative. JSON parsing and very large archives can still stall or exhaust memory on phones. Move parsing into a terminable worker and profile on low-memory devices before broad rollout.
- Medium. Separate builds could drift. A single source now generates the hosted, legacy and portable versions with script hashes. Only deploy public on a dedicated origin. Require review for changes to the worker, generated artifacts and hosting settings. Keep host analytics and injected scripts disabled.
- Medium. Names and activity can identify someone in saved images. Aliases start enabled, explicit confirmation is required to reveal names and chat counts stay out of PNGs. Review every card before sharing. The OS and destination app determine syncing.
- Release checks still required. Run smoke.py, then test a cold offline reopen on physical iOS Safari and Android Chrome, a new worker replacing an older one, low storage, interrupted imports, share cancellation, keyboard navigation, small viewports and reduced motion. Use synthetic fixtures. Review existing artwork ownership and branding before publication.

These are engineering findings and recommendations. Neither an independent security certification nor a legal clearance is implied.
