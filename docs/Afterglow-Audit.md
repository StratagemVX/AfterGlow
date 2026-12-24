# Afterglow v2 • Feature, privacy and security review

25 December 2026 | [Insta Wrapped](https://insta-wrappped.vercel.app/) compared with Afterglow v1 and the revised standalone v2.

**Verdict** — v2 implements all 12 observed story topics and adds a separate confirmed Reel count. Exact parity remains unverified. The reference evidence comes from its public pages, interactive demo, private and public ranking tabs, and formula panel. No personal export was sent to that site. Its server, production code, network traffic and offline cold start were outside this review. Reference privacy claims below are statements from its interface.

## What changed

| Area | Reference observation | Afterglow v1 | Afterglow v2 |
|---|---|---|---|
| Getting started | Demo, picker, drop zone, multipart ZIP | All present | Retained, adds part progress and cancel |
| Export help | Android, iPhone, web, screenshot walkthrough | Device-specific text | Guided steps with highlighted options, back and next. Original screenshots absent |
| Reminders | Google and Apple or Outlook | Google link and ICS | Retained. Local ICS tested, live calendar delivery untested |
| Input | JSON inside Instagram ZIP | ZIP and individual JSON | Retains both. Stored or deflated entries, selected ZIP64 structures. No encrypted archives |
| Coverage | 13 public categories, file and skip totals, time spans | Per-category dates with basic totals | Category count, date spans, file sizes, duplicate totals, partial notices and source list without filenames |
| Repeated data | Exact repeats removed, rewatches counted | Whole files only | Matching files and serialized public rows deduplicated across parts. Different watch times retained |
| Date filter | Years, all time, custom dates | Available | Adds incomplete and reversed date validation, retains custom dates on zone changes |
| Time zone | Device default, overrides | Available | Recomputes local dates, hours and eligible years |
| Username | Filename inference, editable, self omitted | Available | Retained. Check inferred handle when filenames differ |
| Chat consent | Demo enabled, can turn off | Import opt-in | Still off by default. The import switch skips chat files. Later toggle excludes counts from the recap. Delete data to discard imported metadata |
| Source reporting | Original file name, reader versions, skipped sensitive files | Basic totals | Versioned reader, categories, up to 200 anonymized file entries and skip counts. Does not display raw ZIP paths |
| Estimate settings | Quiet gap and late-night window | Available | Adds validation for equal start and end hours, supports crossing midnight |
| Playback | Autoplay, arrows, hold, pause, close, replay | Available | Adds manual playback before launch, initial focus, inactive background and focus return |
| Sharing | Individual cards and selected image pack | PNG, ZIP, system share where available | Retained. Saving pauses playback. Dialog asks before revealing public names |
| Motion | Reduce motion switch | Stops automatic playback | Available before and after creating recap |
| Explanation | Metric values, methods, caveats | Prose, month and day tables | Adds Explore with counts, time spans, rankings, hourly totals, watch history and sources |
| Deletion | Delete and start over | Reload | Clears private detail UI and card labels before reload. Local source files and saved PNGs remain |
| Offline | On-device claim | Standalone HTML | Standalone HTML verified from a cold start in Chromium offline mode |
| Analytics | Footer mentions anonymous usage statistics | No analytics code | No analytics. No HTTP requests in exercised workflows |

## All twelve cards

| Card | Reference | Earlier gap | Revised behavior |
|---|---|---|---|
| 1 · Cover | Period and privacy message | Count included chats | Only non-chat record totals and spans. Demo and partial data labeled |
| 2 · Big number | Post likes, comment likes, comments, saves and story responses | Duplicate records could inflate totals | Repeated public rows removed. Watches, searches and follows excluded |
| 3 · Activity | Top month and breakdown, day grid, streak, accounts | No monthly category breakdown. Watches could substitute for interactions | Monthly category detail, date list, daily intensity grid for last 365 days of activity, streak across selected period |
| 4 · Inner circle | Public top ten and private ranking | Five public accounts, chat totals only | Ten scored accounts with count breakdown. Private tab adds days, message totals and share sent when identity is known |
| 5 · Saved | Total, cadence, busiest month, creators, oldest retained save | Only saves per day | Adds average hours between saves based on inclusive first-to-last save dates. Oldest save is file-wide |
| 6 · Personality | Playful classification and reason | Reason indirect | Overview gives matching rule. Only the demo’s 40 views/day rule is confirmed against the reference. Other thresholds are independent |
| 7 · Peak hour | AM and PM clock, weekday, night and weekend stats | No numeric hour table | Adds hourly list, no inferred peak when interactions are missing |
| 8 · Reels | Combined videos and Reels, history span, top day and creator | Combined and confirmed counts available, row repeats possible | Separate confirmed total, unclassified count, calendar span and monthly split. Counts views, not unique videos or completions |
| 9 · Doomscroll | Longest span, peak sequence, daily minutes, late scrolls, annual projection | Fixed tail, longest duration confused with most views | Separate maximum count from longest elapsed span. Groups gaps up to chosen limit. Shows daily and annual estimates |
| 10 · Time | Session estimate, monthly bars, pre-history comparison | No monthly time graph or prior comparison | Monthly session-start chart and minutes per day before and during the watch window. Excludes chats |
| 11 · Memories | Earliest and latest dated actions | Basic first and last record | Keeps chronological non-chat endpoints, local times and masked handles. Eligible event types may differ from reference |
| 12 · Summary | Activity receipt | Missing data could look like zero | Missing interaction totals show as unavailable. Includes confirmed watches, estimated time, top creator and core counts |

## Privacy and security findings

| Priority | Finding | Treatment and residual risk |
|---|---|---|
| High | v1 used broad regular expressions for chat metadata | A selective JSON scanner reads participant labels and top-level sender and time fields only. Nested timestamps are ignored. With consent, file bytes including text are still decompressed and decoded in memory. Leave chat import off for the strongest separation |
| High | v1 permitted any inline script | A content security policy authorizes the bundled script by SHA-256, blocks inline event attributes, network connections, frames, forms and workers. No runtime dependencies. A person able to replace the HTML could also replace that policy |
| High | Repeated public rows distorted counts | Exact serialized public rows removed. Different key order can defeat matching. Indistinguishable same-time views can merge. Chat files are deduplicated per thread, overlapping individual chat rows are not |
| High | Private information in shared output | Private names and message data stay out of the image renderer. Public names default to first character plus dots. Unmasking requires confirmation. First letters, dates and rare patterns can still identify someone |
| Medium | Large or malformed ZIPs could overwhelm a phone | Entry, directory, byte and row limits, bounded decompression, CRC checks, unsupported entry rejection and partial notices. Large JSON parsing still uses the main thread. Very large archives could exhaust memory before limits |
| Medium | Switching views could leave stale detail text | Clear closed details and story labels, hide private details when tab loses visibility, clear on deletion and page exit. No guarantee of forensic memory erasure |
| Medium | External actions | Google Calendar opens only on explicit click with a generic reminder. Native sharing transfers a PNG to the selected app. Downloads persist outside the recap |
| Medium | Off-device or system exposure | Browser extensions, screen captures, browser history, device backups and sync are outside the app’s control. Use a trusted local browser and review every exported image |
| Medium | Keyboard and motion | Story background made inert, playback controls receive focus, manual playback available. Full assistive technology certification remains open |

## Interpretation and tests

Scores use one point per like or story response, two per save and three per comment. A scroll counts as a doomscroll with ten views or at least five views across twenty minutes. For the final video, v2 adds the mean interval capped at 45 seconds, or 20 seconds for a singleton. App sessions start after ten idle minutes and add 60 seconds each. These are independent estimates. The reference does not publish all rounding, classification or duration rules. Watch history can cover only part of the selected dates.

**Passed in local Chromium with synthetic data**

- Opened from a local file while offline, at 320 × 640 and 390 × 844, with desktop checks at 1440 × 900. Verified width and reviewed rendered cards.
- Tested stored and deflated ZIPs, individual JSON, repeated archives, overlaps between parts, distinct rewatches, missing markers, bad JSON, missing timestamps and corrupt ZIP recovery.
- Verified one-to-one counts, group exclusion, nested timestamp rejection, 50% sent share, consent off, post-import exclusion, self exclusion, hidden names and explicit reveal.
- Exercised all 12 story positions, keyboard navigation, manual playback, details, custom date rejection, Kolkata and New York time conversion and reset.
- Verified all twelve 1080 × 1920 PNG headers, ZIP integrity and a single-card subset. Checked local ICS alarm output.
- Observed zero page HTTP requests with browser networking disabled and enabled during tested flows. Cookie, local storage, session storage and IndexedDB checks were empty at the end of the enabled run. Calendar navigation and native sharing were excluded.

**Still unverified** — real account exports or localized data schemas, exact formula equality, live calendar and native share integrations, physical Android and iOS file handlers, Safari and Firefox, near-limit stress behavior and independent security assessment. Opening local HTML in a preview that blocks JavaScript will not run the app. No live Instagram access or lifetime watch reconstruction is possible from missing records.