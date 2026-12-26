import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { agCreateState, agIngestEntry, agReadZip, agIsReelUrl } = require('./src/parser.js');
const { agInclusiveDays, agComputeReelSummary, agBuildPublicModel, agLocalizeEvents, agSecFmt } = require('./src/model.js');
const { AgPlaybackClock } = require('./src/motion.js');

const read = name => readFileSync('public/' + name, 'utf8');

// 1. Validate scripts parse cleanly
new vm.Script(read('index.html').split('<script>')[1].split('</script>')[0]);
new vm.Script(read('Afterglow.html').split('<script>')[1].split('</script>')[0]);
new vm.Script(read('parser.worker.js'));

// 2. B9: No filename handle inference in app.html
assert.equal(/files\[0\]\.name\.match\(\/\^instagram-/.test(readFileSync('app.html', 'utf8')), false, 'B9: filename handle inference must be removed');

// 3. D1: Inclusive day span (Oct 22 through Dec 4 = 44 days)
assert.equal(agInclusiveDays('2026-10-22', '2026-12-04'), 44);

// 4. D1 / R2: Timezone boundary (2026-01-01 00:15 UTC)
const tzEvt = [{ t: Date.UTC(2026, 0, 1, 0, 15), k: 8, a: 'c1', r: true, watchClass: 'reel' }];
assert.equal(agLocalizeEvents(tzEvt, 'UTC')[0].d, '2026-01-01');
assert.equal(agLocalizeEvents(tzEvt, 'America/Los_Angeles')[0].d, '2025-12-31');

// 5. Section 6A / R2: 100 reconciled watch events (72 Reel, 8 non-Reel video, 20 ambiguous)
const mixWatch = [
  ...Array.from({ length: 72 }, (_, i) => ({ t: Date.UTC(2026, 9, 22) + i * 60000, d: '2026-10-22', k: 8, r: true, watchClass: 'reel' })),
  ...Array.from({ length: 8 }, (_, i) => ({ t: Date.UTC(2026, 9, 22) + i * 60000, d: '2026-10-22', k: 8, r: false, watchClass: 'video' })),
  ...Array.from({ length: 20 }, (_, i) => ({ t: Date.UTC(2026, 9, 22) + i * 60000, d: '2026-10-22', k: 8, r: false, watchClass: 'ambiguous' }))
];
const mixRes = agComputeReelSummary(mixWatch);
assert.equal(mixRes.confirmed, 72);
assert.equal(mixRes.nonReelVideos, 8);
assert.equal(mixRes.unclassified, 20);
assert.equal(mixRes.combined, 100);
assert.equal(mixRes.status, 'confirmed-only');
assert.equal(mixRes.qualifier, 'Confirmed views only · Total unknown');

// 6. R2: 35 unclassified views + 9 saved Reel links -> Unknown, never 35 or 9
const unclassOnly = Array.from({ length: 35 }, (_, i) => ({ t: Date.UTC(2026, 5, 1) + i * 60000, d: '2026-06-01', k: 8, r: false, watchClass: 'unclassified' }));
const unclassRes = agComputeReelSummary(unclassOnly);
assert.equal(unclassRes.status, 'unknown');
assert.equal(unclassRes.displayValue, 'Unknown');
assert.equal(unclassRes.numericTarget, null);

// 7. R2 / A09: Missing vs out-of-range vs empty watch history vs explicitly verified zero
assert.equal(agComputeReelSummary([]).status, 'absent');
assert.equal(agComputeReelSummary([], { watchInOtherPeriod: true, periodLabel: '2026' }).status, 'out-of-range');
assert.equal(agComputeReelSummary([], { watchSourceSeen: true }).status, 'empty-file');
const zeroRes = agComputeReelSummary([], { hasVerifiedWatchCoverage: true });
assert.equal(zeroRes.status, 'verified-zero');
assert.equal(zeroRes.displayValue, '0');
assert.equal(zeroRes.numericTarget, 0);

// 8. S1 / R2: View-event ID dedup across reversed part order + reject chats before decompression
{
  const enc = s => new TextEncoder().encode(s);
  const partA = enc(JSON.stringify([{ view_event_id: 'ev1', timestamp: 1767225600, href: 'https://www.instagram.com/reel/abc/' }]));
  const partB = enc(JSON.stringify([
    { view_event_id: 'ev1', timestamp: 1767225600, type: 'video' },
    { view_event_id: 'ev2', timestamp: 1767225900, href: 'https://www.instagram.com/reel/abc/' }
  ]));
  const s1 = agCreateState(false);
  await agIngestEntry(s1, 'videos_watched.json', partA.length, async () => partA);
  await agIngestEntry(s1, 'reels_watched.json', partB.length, async () => partB);
  assert.equal(s1.publicEvents.length, 2, 'Two distinct view events preserved across overlap');
  assert.equal(s1.publicEvents.filter(e => e.watchClass === 'reel').length, 2);

  // Reject chats before decompression when allowChats=false, path traversal, contacts, media, >96MB
  let reads = 0;
  const s2 = agCreateState(false);
  for (const p of ['messages/inbox/t1/message_1.json', 'contacts/liked_posts.json', '../reels.json', 'media/a.mp4']) {
    await agIngestEntry(s2, p, 30, async () => { reads++; return new Uint8Array(0); });
  }
  await agIngestEntry(s2, 'liked_posts.json', 97000000, async () => { reads++; return new Uint8Array(0); });
  assert.equal(reads, 0, 'Forbidden entries must never trigger readFn');
  assert.equal(s2.publicStats.bad, 1);

  // Multi-item string_list_data expansion (real Instagram story_likes / liked_posts exports)
  const multiRow = enc(JSON.stringify([{
    title: 'story_creator',
    string_list_data: [
      { timestamp: 1767225600, href: 'https://www.instagram.com/story_creator/' },
      { timestamp: 1767225700, href: 'https://www.instagram.com/story_creator/' },
      { timestamp: 1767225800, href: 'https://www.instagram.com/story_creator/' }
    ]
  }]));
  const s3 = agCreateState(false);
  await agIngestEntry(s3, 'story_likes.json', multiRow.length, async () => multiRow);
  assert.equal(s3.publicEvents.length, 3, 'All string_list_data entries must be counted');

  // Reel URL validation (never follows links, strict instagram.com host)
  assert.equal(agIsReelUrl('https://www.instagram.com/reel/XYZ123/'), true);
  assert.equal(agIsReelUrl('https://evil.example/reel/XYZ123/'), false);
  assert.equal(agIsReelUrl('/reels/ABC/'), true);
}

// 9. B8 / P5: Malformed private chat never alters public stats, model, or partial flag
{
  const enc = s => new TextEncoder().encode(s);
  const s = agCreateState(true);
  const pub = enc(JSON.stringify([{ timestamp: 1767225600, type: 'reel' }]));
  await agIngestEntry(s, 'reels_watched.json', pub.length, async () => pub);
  await agIngestEntry(s, 'messages/inbox/secret_dir/message_1.json', 10, async () => enc('{broken'));
  assert.equal(s.publicStats.bad, 0);
  assert.equal(s.privateStats.bad, 1);
  const model = agBuildPublicModel({
    publicEvents: s.publicEvents, publicFound: s.publicFound, publicStats: s.publicStats,
    duplicates: s.duplicates, period: '2026', since: '2026-01-01', until: '2026-12-31',
    zone: 'UTC', ownerHandle: '', mask: true, gapMin: 5, nightStart: 0, nightEnd: 5,
    isDemo: false, hasVerifiedWatchCoverage: false
  });
  assert.equal(model.partial, false);
  assert.equal(model.reelSummary.confirmed, 1);
}

// 10. Account conflict detection stops merge
{
  const enc = s => new TextEncoder().encode(s);
  const s = agCreateState(false);
  const a1 = enc(JSON.stringify({ account_username: 'alice', liked_posts: [{ timestamp: 1767225600 }] }));
  const a2 = enc(JSON.stringify({ account_username: 'bob', liked_posts: [{ timestamp: 1767225900 }] }));
  await agIngestEntry(s, 'liked_posts_1.json', a1.length, async () => a1);
  await agIngestEntry(s, 'liked_posts_2.json', a2.length, async () => a2);
  assert.equal(s.accountConflict, true);
}

// 11. B5: Oldest save is selected-period only & generic video does not trigger Reels Regular
{
  const pub = [
    { k: 3, t: Date.UTC(2024, 0, 10), a: 'old_creator', r: false },
    { k: 3, t: Date.UTC(2026, 2, 15), a: 'new_creator', r: false },
    ...Array.from({ length: 50 }, (_, i) => ({ k: 8, t: Date.UTC(2026, 5, 1) + i * 60000, a: 'v1', r: false, watchClass: 'unclassified' }))
  ];
  const m = agBuildPublicModel({
    publicEvents: pub, publicFound: new Set([3, 8]),
    publicStats: { bad: 0, budgetExceeded: false }, duplicates: Array(14).fill(0),
    period: '2026', since: '2026-01-01', until: '2026-12-31', zone: 'UTC',
    ownerHandle: '', mask: true, gapMin: 5, nightStart: 0, nightEnd: 5,
    isDemo: false, hasVerifiedWatchCoverage: false
  });
  assert.equal(m.persona, 'Video Regular', 'B5: generic videos must not be labeled Reels Regular');
  assert.ok(m.cards[4].lines.some(l => l.includes('2026-03-15')), 'B5: oldest save must come from selected period');
  assert.ok(!m.cards[4].lines.some(l => l.includes('2024-01-10')));
}

// 12. B4 / M3 / M4: Controllable monotonic clock, simultaneous pause reasons, counter targets
{
  let t = 0;
  const clk = new AgPlaybackClock({ cardDurationMs: 8500, counterDurationMs: 1200, now: () => t });
  clk.startCard();
  clk.startCounter();
  assert.equal(clk.counterValue(12345678), 0);
  t = 300; // 25% of counter
  clk.tick();
  const mid = clk.counterValue(12345678);
  assert.ok(mid > 0 && mid < 12345678);
  clk.pause('manual');
  clk.pause('inspecting');
  t = 30300; // hidden for 30s
  clk.resume('inspecting');
  assert.equal(clk.pauseReasons.has('manual'), true, 'Closing modal must not override manual pause');
  assert.equal(clk.tick().shouldAdvance, false);
  clk.resume('manual');
  t += 900; // remaining 900ms of counter
  clk.tick();
  assert.equal(clk.counterValue(12345678), 12345678);
  for (const tgt of [0, 1, 999, 1000, 12345678]) {
    assert.equal(clk.counterValue(tgt), tgt);
  }
  clk.setReducedMotion(true);
  assert.equal(clk.counterValue(999), 999);
}

// 13. B2: Service worker scopes, no auto skipWaiting/clients.claim, inventory check
for (const scope of ['https://example.invalid/', 'https://example.invalid/iphone/']) {
  const handlers = {};
  let skipped = false, claimed = false;
  const self = {
    registration: { scope },
    skipWaiting: () => { skipped = true; },
    clients: { claim: () => { claimed = true; } },
    addEventListener: (type, fn) => { handlers[type] = fn; }
  };
  vm.runInNewContext(read('sw.js'), { self, URL, Response, atob });
  handlers.install?.({ waitUntil: p => p });
  handlers.activate?.({ waitUntil: p => p });
  assert.equal(skipped, false, 'B2: must not skipWaiting automatically on install');
  assert.equal(claimed, false, 'B2: must not clients.claim automatically on activate');
  let reply;
  handlers.message({ data: { type: 'check-offline' }, ports: [{ postMessage: v => { reply = v; } }] });
  assert.ok(reply && reply.buildId && reply.scope === scope && Array.isArray(reply.assets));
  let res;
  handlers.fetch({ request: { method: 'GET', url: scope + 'index.html' }, respondWith: r => { res = r; } });
  assert.equal(await res.text(), read('index.html'));
  let blocked;
  handlers.fetch({ request: { method: 'GET', url: scope + 'index.html?x=1' }, respondWith: r => { blocked = r; } });
  assert.equal(blocked, undefined, 'Query strings must never be served from SW cache');
}

// 14. C1: Verify release-manifest.json hashes
const manifest = JSON.parse(readFileSync('release-manifest.json', 'utf8'));
assert.equal(manifest.signed, false);
for (const [rel, meta] of Object.entries(manifest.artifacts)) {
  const data = readFileSync('public/' + rel);
  assert.equal(data.length, meta.bytes);
  assert.equal(createHash('sha256').update(data).digest('hex'), meta.sha256);
}

// 15. Owner handle extracted cleanly across profile files without false conflicts
{
  const enc = s => new TextEncoder().encode(s);
  const pi = enc(JSON.stringify({
    profile_user: [{
      string_map_data: {
        Email: { value: 'private@example.com' },
        'Phone Number': { value: '+919999999999' },
        Username: { value: 'RealOwner.99' }
      }
    }]
  }));
  const signup = enc(JSON.stringify({
    account_history_registration_info: [{ string_map_data: { Username: { value: 'older_signup_name' } } }]
  }));
  const st = agCreateState(false);
  await agIngestEntry(st, 'personal_information/personal_information/personal_information.json', pi.length, async () => pi);
  await agIngestEntry(st, 'security_and_login_information/login_and_profile_creation/signup_details.json', signup.length, async () => signup);
  assert.equal(st.accountConflict, false, 'Historical signup details must not conflict with current personal_information.json');
  assert.equal(st.primaryOwnerHandle, 'realowner.99');
  assert.equal(st.publicEvents.length, 0);
  assert.equal(st.publicStats.bad, 0);
  assert.equal(JSON.stringify([...st.ownerHandles]).includes('private@example.com'), false);
}

// 16. Second Audit V2.1: Interaction vs activity days, peak ties, Card 04 groups, Card 02 Unavailable, Card 10 duration, Card 11 Reel milestone, Card 12 all 5 actions
{
  const evs = [
    { t: Date.UTC(2024, 1, 29, 10, 0), k: 0, a: 'alpha', r: false },
    { t: Date.UTC(2024, 1, 29, 10, 1), k: 1, a: 'alpha', r: false },
    { t: Date.UTC(2024, 1, 29, 14, 0), k: 2, a: 'alpha', r: false },
    { t: Date.UTC(2024, 1, 29, 14, 5), k: 3, a: 'alpha', r: false },
    { t: Date.UTC(2024, 1, 29, 18, 0), k: 6, a: 'alpha', r: false },
    { t: Date.UTC(2024, 2, 1, 9, 0), k: 8, a: 'beta', r: true, watchClass: 'reel' }
  ];
  const m = agBuildPublicModel({
    publicEvents: evs, publicFound: new Set([0, 1, 2, 3, 8]),
    publicStats: { bad: 0, budgetExceeded: false }, duplicates: Array(14).fill(0),
    period: '2024', since: '2024-01-01', until: '2024-12-31', zone: 'UTC',
    ownerHandle: '', mask: true, gapMin: 5, nightStart: 0, nightEnd: 5,
    isDemo: false, hasVerifiedWatchCoverage: false
  });
  assert.equal(m.interactionDays, 1, 'Only Feb 29 has interactions');
  assert.equal(m.recordedActivityDays, 2, 'Feb 29 + Mar 1 recorded activity days');
  assert.equal(m.bestStreak, 1, 'Video-only Tuesday must not extend interaction streak');
  assert.equal(m.tiedHours.length, 2, '10 AM and 2 PM tied at 2 interactions each (18:00 has 1)');
  assert.equal(m.peak, '2 hours tied');
  assert.equal(m.cards[2].chart.year, 2024);
  assert.equal(m.cards[3].creatorsList[0].groups, 4, 'All 4 contribution groups counted for alpha');
  assert.ok(m.cards[10].lines.some(l => l.includes('First confirmed Reel')));
  assert.ok(m.cards[11].lines.some(l => l.startsWith('Comment likes:')));
  // Missing category reports Unavailable instead of dash
  const mMiss = agBuildPublicModel({
    publicEvents: [{ t: Date.UTC(2026, 0, 1, 12, 0), k: 0, a: 'only_like', r: false }],
    publicFound: new Set([0]), publicStats: { bad: 0, budgetExceeded: false }, duplicates: Array(14).fill(0),
    period: '2026', since: '2026-01-01', until: '2026-12-31', zone: 'UTC',
    ownerHandle: '', mask: true, gapMin: 5, nightStart: 0, nightEnd: 5,
    isDemo: false, hasVerifiedWatchCoverage: false
  });
  assert.ok(mMiss.cards[1].lines.some(l => l.includes('Unavailable')));
}

// 17. V.06 accuracy & parser invariants: recordedStreak, agSecFmt, eligible weekendRatio, HTML detection, 1:1-only chats, clock A05
{
  assert.equal(agSecFmt(365), '6 min 5 s');
  assert.equal(agSecFmt(60), '1 min');
  // Sat Jan 3, Sun Jan 4, Mon Jan 5, 2026: 1 event each => 2 weekend events / 2 weekend days = 1.0 rate; 1 weekday event / 1 weekday = 1.0 rate => 1.0x
  const wkndEvs = [
    { t: Date.UTC(2026, 0, 3, 12, 0), k: 0, a: 'u1', r: false },
    { t: Date.UTC(2026, 0, 4, 12, 0), k: 0, a: 'u1', r: false },
    { t: Date.UTC(2026, 0, 5, 12, 0), k: 0, a: 'u1', r: false }
  ];
  const mWknd = agBuildPublicModel({
    publicEvents: wkndEvs, publicFound: new Set([0]),
    publicStats: { bad: 0, budgetExceeded: false }, duplicates: Array(14).fill(0),
    period: '2026', since: '2026-01-01', until: '2026-12-31', zone: 'UTC',
    ownerHandle: '', mask: true, gapMin: 5, nightStart: 0, nightEnd: 5,
    isDemo: false, hasVerifiedWatchCoverage: false, watchSourceSeen: false
  });
  assert.equal(mWknd.weekendRatio, 1, 'Weekend vs weekday rate must divide by eligible calendar days in span');
  // Feb 29 (like) + Mar 1 (watch) -> recordedStreak = 2, bestStreak = 1
  const streakEvs = [
    { t: Date.UTC(2024, 1, 29, 10, 0), k: 0, a: 'alpha', r: false },
    { t: Date.UTC(2024, 2, 1, 9, 0), k: 8, a: 'beta', r: true, watchClass: 'reel' }
  ];
  const mStreak = agBuildPublicModel({
    publicEvents: streakEvs, publicFound: new Set([0, 8]),
    publicStats: { bad: 0, budgetExceeded: false }, duplicates: Array(14).fill(0),
    period: '2024', since: '2024-01-01', until: '2024-12-31', zone: 'UTC',
    ownerHandle: '', mask: true, gapMin: 5, nightStart: 0, nightEnd: 5,
    isDemo: false, hasVerifiedWatchCoverage: false, watchSourceSeen: true
  });
  assert.equal(mStreak.bestStreak, 1);
  assert.equal(mStreak.recordedStreak, 2);
  // Out-of-period watch detection
  const mOutPeriod = agBuildPublicModel({
    publicEvents: [{ t: Date.UTC(2025, 4, 10, 9, 0), k: 8, a: 'beta', r: true, watchClass: 'reel' }, { t: Date.UTC(2026, 4, 10, 9, 0), k: 0, a: 'alpha', r: false }],
    publicFound: new Set([0, 8]),
    publicStats: { bad: 0, budgetExceeded: false }, duplicates: Array(14).fill(0),
    period: '2026', since: '2026-01-01', until: '2026-12-31', zone: 'UTC',
    ownerHandle: '', mask: true, gapMin: 5, nightStart: 0, nightEnd: 5,
    isDemo: false, hasVerifiedWatchCoverage: false, watchSourceSeen: true
  });
  assert.equal(mOutPeriod.watchInOtherPeriod, true);
  // Parser: HTML detection & 1:1-only chat filter
  const enc = s => new TextEncoder().encode(s);
  const stHtml = agCreateState(true);
  await agIngestEntry(stHtml, 'your_instagram_activity/likes/liked_posts.html', 15, async () => enc('<html>hi</html>'));
  assert.equal(stHtml.htmlExportDetected, true);
  const stChats = agCreateState(true);
  const oneOnOne = enc(JSON.stringify({ participants: [{ name: 'me' }, { name: 'pal' }], messages: [{ sender_name: 'pal', timestamp_ms: 1767226200000 }] }));
  const groupChat = enc(JSON.stringify({ participants: [{ name: 'me' }, { name: 'a' }, { name: 'b' }], messages: [{ sender_name: 'a', timestamp_ms: 1767226200000 }] }));
  await agIngestEntry(stChats, 'messages/inbox/one_1/message_1.json', oneOnOne.length, async () => oneOnOne);
  await agIngestEntry(stChats, 'messages/inbox/grp_1/message_1.json', groupChat.length, async () => groupChat);
  assert.equal(stChats.privateEvents.length, 1, 'Only 1:1 messages retained');
  assert.equal(stChats.privateStats.skip, 1, 'Group chats skipped');
  // Clock share pause/resume preserves manual pause (A05)
  const ck = new AgPlaybackClock({ cardDurationMs: 8500, counterDurationMs: 1200, now: () => 1000 });
  ck.pause('manual');
  ck.pause('sharing');
  ck.resume('sharing');
  assert.equal(ck.pauseReasons.has('manual'), true);
  assert.equal(ck.pauseReasons.has('sharing'), false);
}

console.log('ALL UNIT & CONTRACT CHECKS PASSED (17 suites, 0 failed)');
