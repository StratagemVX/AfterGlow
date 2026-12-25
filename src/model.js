// AfterGlow pure immutable recap model (public-only allowlist + separate private model)
'use strict';

const AG_TITLES = [
  'Cover', 'Interactions', 'Calendar', 'Creators', 'Saves', 'Personality',
  'Peak hour', 'Total Reels Watched', 'Sessions', 'Estimated activity time', 'Memories', 'Keepsake'
];

const AG_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const AG_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function agPad(x) { return String(x).padStart(2, '0'); }
function agHourLabel(x) { return (x % 12 || 12) + (x < 12 ? ' AM' : ' PM'); }
function agFmtNum(x) { return x.toLocaleString('en-US'); }
function agDayNum(d) { return Date.parse(d + 'T00:00:00Z') / 86400000; }
function agInclusiveDays(firstDate, lastDate) {
  if (!firstDate || !lastDate) return 0;
  return Math.max(0, agDayNum(lastDate) - agDayNum(firstDate) + 1);
}
function agMonthLabel(ym) { return AG_MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }
function agSpan(arr) { return arr.length ? arr[0].d + ' → ' + arr[arr.length - 1].d : 'Unavailable'; }
function agWeekday(d) { return new Date(d + 'T00:00:00Z').getUTCDay(); }
function agMins(sec) { return Math.round(sec / 60) + ' min'; }

function agRank(arr, fn, weight = () => 1) {
  const m = new Map();
  for (const e of arr) {
    const k = fn(e);
    if (k !== '' && k != null) m.set(k, (m.get(k) || 0) + weight(e));
  }
  return [...m].sort((a, b) => b[1] - a[1]);
}

function agSessions(arr, gapMin, tailSec) {
  const out = [];
  let s = null;
  for (const e of arr) {
    const newSession = !s || (gapMin === 10 && tailSec === 60
      ? (e.t - s.end) >= gapMin * 60000
      : (e.t - s.end) > gapMin * 60000);
    if (newSession) {
      s = { start: e, end: e.t, n: 0 };
      out.push(s);
    }
    s.end = e.t;
    s.n++;
    s.span = (s.end - s.start.t) / 1000;
    s.sec = s.span + (tailSec === 60 ? 60 : (s.n === 1 ? 20 : Math.min(45, s.span / (s.n - 1))));
  }
  return out;
}

function agLocalizeEvents(events, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  let minute = -1;
  let day = '';
  let hour = 0;
  let time = '';
  return events.map(e => {
    const m = Math.floor(e.t / 60000);
    if (m !== minute) {
      minute = m;
      const parts = Object.fromEntries(fmt.formatToParts(e.t).map(x => [x.type, x.value]));
      day = `${parts.year}-${parts.month}-${parts.day}`;
      hour = +parts.hour;
      time = `${parts.hour}:${parts.minute}`;
    }
    return { ...e, d: day, h: hour, time };
  }).sort((a, b) => a.t - b.t);
}

// Section 6A: Single source of truth for Total Reels Watched
function agComputeReelSummary(watchEvents, opts = {}) {
  let confirmed = 0;
  let nonReelVideos = 0;
  let unclassified = 0;
  let ambiguous = 0;
  const monthly = new Map();

  for (const e of watchEvents) {
    const cls = e.watchClass || (e.r ? 'reel' : 'unclassified');
    const ym = e.d.slice(0, 7);
    if (!monthly.has(ym)) monthly.set(ym, { confirmed: 0, nonReel: 0, unclassified: 0 });
    const bucket = monthly.get(ym);
    if (cls === 'reel') {
      confirmed++;
      bucket.confirmed++;
    } else if (cls === 'video') {
      nonReelVideos++;
      bucket.nonReel++;
    } else if (cls === 'ambiguous') {
      ambiguous++;
      unclassified++;
      bucket.unclassified++;
    } else {
      unclassified++;
      bucket.unclassified++;
    }
  }

  const combined = confirmed + nonReelVideos + unclassified;
  const firstDate = watchEvents.length ? watchEvents[0].d : null;
  const lastDate = watchEvents.length ? watchEvents[watchEvents.length - 1].d : null;
  const partial = Boolean(opts.partial || opts.budgetExceeded);
  const verifiedCoverage = Boolean(opts.hasVerifiedWatchCoverage && !partial && ambiguous === 0 && unclassified === 0);

  let status = 'unknown';
  let displayValue = 'Unknown';
  let numericTarget = null;
  let qualifier = 'Not available in this export';

  if (confirmed > 0) {
    numericTarget = confirmed;
    displayValue = agFmtNum(confirmed);
    if (!partial && unclassified === 0 && ambiguous === 0) {
      status = 'recorded';
      qualifier = 'Recorded views in this export';
    } else {
      status = 'confirmed-only';
      qualifier = 'Confirmed views only · Total unknown';
    }
  } else if (combined === 0 && verifiedCoverage) {
    status = 'verified-zero';
    numericTarget = 0;
    displayValue = '0';
    qualifier = 'No Reel views recorded in this period';
  } else if (combined > 0) {
    status = 'unknown';
    displayValue = 'Unknown';
    numericTarget = null;
    qualifier = 'Only unclassified video views found · Total unknown';
  } else {
    status = 'unknown';
    displayValue = 'Unknown';
    numericTarget = null;
    qualifier = 'Watch history not available in this export';
  }

  return Object.freeze({
    status,
    confirmed,
    nonReelVideos,
    unclassified,
    ambiguous,
    combined,
    displayValue,
    numericTarget,
    qualifier,
    firstDate,
    lastDate,
    coverageDays: agInclusiveDays(firstDate, lastDate),
    duplicates: opts.watchDuplicates || 0,
    skipped: opts.watchSkipped || 0,
    monthly: [...monthly.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  });
}

// Explicit field allowlist public-only model (B8 / Privacy by construction)
function agBuildPublicModel({ publicEvents, publicFound, publicStats, duplicates, period, since, until, zone, ownerHandle, mask, gapMin, nightStart, nightEnd, isDemo, hasVerifiedWatchCoverage }) {
  const localized = agLocalizeEvents(publicEvents, zone);
  const selected = localized.filter(e =>
    period === 'All time' ||
    (period === 'Custom' ? (e.d >= since && e.d <= until) : e.d.startsWith(period))
  );
  const by = k => selected.filter(e => e.k === k);
  const actions = selected.filter(e => e.k === 0 || e.k === 1 || e.k === 2 || e.k === 3 || e.k === 6);
  const w = by(8);
  const saves = by(3);
  const who = e => (ownerHandle && e.a === ownerHandle) ? '' : e.a;

  const aliases = new Map();
  function alias(x) {
    if (!x) return 'Unavailable';
    if (!mask) return '@' + x;
    if (!aliases.has(x)) aliases.set(x, 'Creator ' + (aliases.size + 1));
    return aliases.get(x);
  }

  const reelSummary = agComputeReelSummary(w, {
    partial: publicStats.bad > 0,
    budgetExceeded: publicStats.budgetExceeded,
    hasVerifiedWatchCoverage,
    watchDuplicates: duplicates[8] || 0,
    watchSkipped: 0
  });

  function agDurHm(sec) {
    const mins = Math.round(sec / 60);
    if (mins < 60) return mins + ' min';
    const h = Math.floor(mins / 60), m = mins % 60;
    return h + 'h ' + m + 'm';
  }

  const topMap = new Map();
  for (const e of actions) {
    const k = who(e);
    if (!k) continue;
    if (!topMap.has(k)) topMap.set(k, { pts: 0, events: 0, postLikes: 0, commentLikes: 0, comments: 0, saves: 0, reactions: 0 });
    const rec = topMap.get(k);
    const wgt = [1, 1, 3, 2, 0, 0, 1][e.k];
    rec.pts += wgt;
    rec.events++;
    if (e.k === 0) rec.postLikes++;
    else if (e.k === 1) rec.commentLikes++;
    else if (e.k === 2) rec.comments++;
    else if (e.k === 3) rec.saves++;
    else if (e.k === 6) rec.reactions++;
  }
  const top = [...topMap.entries()]
    .sort((a, b) => (b[1].pts - a[1].pts) || (b[1].events - a[1].events) || a[0].localeCompare(b[0]))
    .map(([k, rec]) => [k, rec.pts]);
  const creatorParts = (k) => {
    const rec = topMap.get(k);
    if (!rec) return '';
    const bits = [];
    if (rec.postLikes) bits.push(`♥ ${agFmtNum(rec.postLikes)}`);
    if (rec.commentLikes || rec.comments) bits.push(`💬 ${agFmtNum(rec.commentLikes + rec.comments)}`);
    if (rec.reactions) bits.push(`✦ ${agFmtNum(rec.reactions)}`);
    if (rec.saves) bits.push(`⚑ ${agFmtNum(rec.saves)}`);
    return bits.join(' · ') || `${agFmtNum(rec.pts)} pts`;
  };
  const saved = agRank(saves, who);
  const watched = agRank(w, who);
  const monthly = agRank(actions, e => e.d.slice(0, 7));
  const daily = agRank(actions, e => e.d).sort((a, b) => a[0].localeCompare(b[0]));
  const hrs = agRank(actions, e => e.h);
  const wd = agRank(actions, e => agWeekday(e.d));
  let best = 0; let prev = -2; let run = 0;
  for (const [d] of daily) {
    const n = agDayNum(d);
    run = n === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = n;
  }

  const maxHrCount = hrs.length ? hrs[0][1] : 0;
  const tiedHours = maxHrCount ? hrs.filter(([, n]) => n === maxHrCount).map(([h]) => h).sort((a, b) => a - b) : [];

  const late = e => nightStart <= nightEnd ? (e.h >= nightStart && e.h < nightEnd) : (e.h >= nightStart || e.h < nightEnd);
  const nightRate = actions.filter(late).length / (actions.length || 1);
  const weekends = actions.filter(e => { const day = agWeekday(e.d); return day === 0 || day === 6; }).length;
  const scroll = agSessions(w, gapMin, 20);
  const longest = scroll.reduce((x, y) => (!x || y.span > x.span) ? y : x, null);
  const binge = scroll.filter(s => s.n >= 10 || (s.n >= 5 && s.span >= 1200));
  const app = agSessions(selected, 10, 60);
  const appMonthly = agRank(app, s => s.start.d.slice(0, 7), s => s.sec / 60).sort((a, b) => a[0].localeCompare(b[0]));
  const beforeWatch = w.length ? selected.filter(e => e.d < w[0].d) : [];
  const beforeWatchSpan = beforeWatch.length ? agInclusiveDays(beforeWatch[0].d, beforeWatch[beforeWatch.length - 1].d) : 0;
  const duringWatch = w.length ? selected.filter(e => e.d >= w[0].d && e.d <= w[w.length - 1].d) : [];
  const watchDays = agRank(w, e => e.d);
  const coverageDays = reelSummary.coverageDays;

  // Daily stacked breakdown for short watch windows (<= 45 days), monthly otherwise
  const watchDailyMap = new Map();
  for (const e of w) {
    if (!watchDailyMap.has(e.d)) watchDailyMap.set(e.d, { confirmed: 0, nonReel: 0, unclassified: 0 });
    const cls = e.watchClass || (e.r ? 'reel' : 'unclassified');
    const b = watchDailyMap.get(e.d);
    if (cls === 'reel') b.confirmed++;
    else if (cls === 'video') b.nonReel++;
    else b.unclassified++;
  }
  const useDailyWatch = coverageDays > 0 && coverageDays <= 45;
  const stackedBars = useDailyWatch
    ? [...watchDailyMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => ({ key: k, label: k.slice(5).replace('-', '/'), ...v }))
    : reelSummary.monthly.map(([ym, v]) => ({ key: ym, label: AG_MONTHS[+ym.slice(5, 7) - 1][0], ...v }));

  // B5 / P46: Personality uses unrounded values for thresholds & suppresses Reel title without confirmed Reels
  const confirmedDaily = coverageDays ? (reelSummary.confirmed / coverageDays) : 0;
  const videoDaily = coverageDays ? (w.length / coverageDays) : 0;
  const reactCommentPct = actions.length ? Math.round(100 * (by(2).length + by(6).length) / actions.length) : 0;
  const nightPct = Math.round(100 * nightRate);
  const savePct = actions.length ? Math.round(100 * saves.length / actions.length) : 0;
  const persona = !selected.length ? 'Unknown'
    : confirmedDaily >= 40 ? 'Reels Regular'
      : videoDaily >= 40 ? 'Video Regular'
        : !actions.length ? 'Unknown'
          : nightRate >= 0.25 ? 'Night Owl'
            : (saves.length >= actions.length * 0.2 && saves.length) ? 'Collector'
              : reactCommentPct >= 65 ? 'Social Butterfly'
                : by(2).length > by(0).length ? 'Conversationalist'
                  : 'Explorer';
  const personaWhy = persona === 'Reels Regular'
    ? `${confirmedDaily.toFixed(1)} confirmed Reels/day across ${coverageDays} days.`
    : persona === 'Video Regular'
      ? `${videoDaily.toFixed(1)} watched videos/day across ${coverageDays} days (no Reel confirmation).`
      : persona === 'Night Owl'
        ? `${nightPct}% of interactions occurred between ${agHourLabel(nightStart)} and ${agHourLabel(nightEnd)}.`
        : persona === 'Collector'
          ? `${savePct}% of interactions were saved posts (${agFmtNum(saves.length)} saves).`
          : persona === 'Social Butterfly'
            ? `${reactCommentPct}% of activity was story reactions & comments.`
            : persona === 'Conversationalist'
              ? `Wrote ${agFmtNum(by(2).length)} comments vs ${agFmtNum(by(0).length)} likes.`
              : `${agFmtNum(actions.length)} interactions across ${top.length} creators.`;

  const count = k => publicFound.has(k) ? agFmtNum(by(k).length) : 'Unavailable';
  const periodLabel = period === 'Custom' ? `${since} – ${until}` : period;
  const interactionDays = daily.length;
  const recordedActivityDays = new Set(selected.map(e => e.d)).size;
  const selectedSpan = selected.length ? `${selected[0].d} → ${selected[selected.length - 1].d}` : periodLabel;
  const wt = scroll.reduce((s, x) => s + x.sec, 0);
  const totalSec = app.reduce((s, x) => s + x.sec, 0);
  const peak = !tiedHours.length ? 'Unknown'
    : tiedHours.length === 1 ? agHourLabel(tiedHours[0])
      : `${tiedHours.length} hours tied`;
  const peakSub = tiedHours.length > 1
    ? tiedHours.slice(0, 3).map(agHourLabel).join(' · ') + (tiedHours.length > 3 ? '…' : '')
    : (tiedHours.length === 1 ? `your peak hour (${agFmtNum(maxHrCount)} actions)` : 'your peak hour');
  const busy = monthly.length ? agMonthLabel(monthly[0][0]) : 'Unknown';
  const oldestSaveInPeriod = saves.length ? saves[0] : null; // B5: selected period only!
  const firstFollow = by(4)[0] || null;
  const firstConfirmedReel = w.find(e => e.watchClass === 'reel' || e.r) || null;
  const saveSpanDays = saves.length ? agInclusiveDays(saves[0].d, saves[saves.length - 1].d) : 0;
  const list = (q, n = 4) => q.slice(0, n).map(([x, y], i) => `${i + 1}   ${alias(x)}   ·   ${agFmtNum(y)}`);
  const biggestInteractionDay = daily.length ? daily.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;

  // Build chronologically sorted timeline items; omit minute-level clock time in public/masked view (P51)
  const memItems = [];
  if (selected.length) memItems.push({ t: selected[0].t, text: `First recorded activity · ${selected[0].d}${!mask && who(selected[0]) ? ' · ' + alias(who(selected[0])) : ''}` });
  if (firstFollow) memItems.push({ t: firstFollow.t, text: `First follow · ${firstFollow.d}${who(firstFollow) ? ' · ' + alias(who(firstFollow)) : ''}` });
  if (oldestSaveInPeriod) memItems.push({ t: oldestSaveInPeriod.t, text: `First save in period · ${oldestSaveInPeriod.d}${who(oldestSaveInPeriod) ? ' · ' + alias(who(oldestSaveInPeriod)) : ''}` });
  if (firstConfirmedReel) memItems.push({ t: firstConfirmedReel.t, text: `First confirmed Reel · ${firstConfirmedReel.d}${who(firstConfirmedReel) ? ' · ' + alias(who(firstConfirmedReel)) : ''}` });
  if (selected.length > 1) memItems.push({ t: selected[selected.length - 1].t, text: `Latest recorded activity · ${selected[selected.length - 1].d}${!mask && who(selected[selected.length - 1]) ? ' · ' + alias(who(selected[selected.length - 1])) : ''}` });
  memItems.sort((a, b) => a.t - b.t);
  const memLines = memItems.map(x => x.text);
  if (biggestInteractionDay) memLines.push(`Biggest interaction day · ${biggestInteractionDay[0]} · ${agFmtNum(biggestInteractionDay[1])} interactions`);

  const yearMatch = /^\d{4}$/.test(period) ? Number(period) : null;

  // Reconcile all 5 interaction types for Keepsake & Interactions
  const actionRows = [
    ['Liked posts', 0],
    ['Story reactions', 6],
    ['Saved posts', 3],
    ['Liked comments', 1],
    ['Comments', 2]
  ];
  const keepsakeLines = [
    ...actionRows.filter(([, k]) => publicFound.has(k)).map(([lbl, k]) => `${lbl}:${count(k)}`),
    reelSummary.confirmed > 0
      ? `Confirmed Reels:${agFmtNum(reelSummary.confirmed)}`
      : (reelSummary.combined > 0 ? `Videos & Reels watched:${agFmtNum(reelSummary.combined)}` : ''),
    top.length ? `Top creator:${alias(top[0][0])}` : '',
    `Days with interactions:${agFmtNum(interactionDays)}`,
    `Days with recorded activity:${agFmtNum(recordedActivityDays)}`,
    `Peak hour:${peak}`,
    selected.length ? `Estimated activity time:${agDurHm(totalSec)}` : '',
    `Period & zone:${selectedSpan} · ${zone}`
  ].filter(Boolean);

  const cards = [
    {
      id: 'cover', title: 'Cover',
      big: reelSummary.displayValue,
      sub: 'Total Reels Watched',
      qualifier: reelSummary.qualifier,
      lines: [
        isDemo ? 'DEMO · SAMPLE DATA' : '',
        `${selectedSpan} · ${zone}`,
        actions.length ? `${agFmtNum(actions.length)} interactions (${agFmtNum(interactionDays)} days)` : 'No interactions in period',
        reelSummary.combined ? `${agFmtNum(reelSummary.combined)} combined video views` : 'Watch history unavailable'
      ].filter(Boolean),
      note: isDemo ? 'Sample dataset · processed offline.' : 'Processed locally on this device · zero uploads.',
      chart: 'burst'
    },
    {
      id: 'interactions', title: 'Interactions',
      big: actions.length ? agFmtNum(actions.length) + ' interactions' : 'Unavailable',
      sub: 'all dated actions',
      lines: actionRows.map(([lbl, k]) => `${lbl}    ${count(k)}`),
      note: 'Likes, story reactions, saves, liked comments and comments in period.'
    },
    {
      id: 'calendar', title: 'Calendar',
      big: busy,
      sub: 'busiest month',
      lines: [
        `${agFmtNum(monthly[0]?.[1] || 0)} interactions that month`,
        `${agFmtNum(interactionDays)} days with interactions`,
        `${best} day interaction streak`,
        `${top.length} creators reached`
      ],
      note: `Dated interactions across ${selectedSpan}.`,
      chart: { daily, monthly, year: yearMatch, uniqueCreators: top.length }
    },
    {
      id: 'creators', title: 'Creators',
      big: top.length ? alias(top[0][0]) : 'Unavailable',
      sub: 'your inner circle',
      lines: list(top, 10),
      creatorsList: top.slice(0, 10).map(([x, y], idx) => ({
        rank: idx + 1,
        name: alias(x),
        pts: y,
        breakdown: creatorParts(x),
        groups: [topMap.get(x).postLikes, topMap.get(x).commentLikes + topMap.get(x).comments, topMap.get(x).reactions, topMap.get(x).saves].filter(Boolean).length
      })),
      note: 'Score: post/comment like & reaction +1, save +2, comment +3. Tie-break: events, then handle. Chats excluded.'
    },
    {
      id: 'saves', title: 'Saves',
      big: count(3),
      sub: 'posts saved',
      lines: [
        ...list(saved, 3),
        'Top month · ' + (saves.length ? agMonthLabel(agRank(saves, e => e.d.slice(0, 7))[0][0]) : 'Unavailable'),
        'Oldest in period · ' + (oldestSaveInPeriod?.d || 'Unavailable'),
        saves.length ? `${(saves.length / saveSpanDays).toFixed(1)}/day across ${saveSpanDays} days in span` : ''
      ].filter(Boolean),
      note: 'Saved records present at export time within selected dates.'
    },
    {
      id: 'personality', title: 'Personality',
      big: persona,
      sub: 'Just for fun',
      qualifier: personaWhy,
      lines: [
        `${nightPct}% between ${agHourLabel(nightStart)} and ${agHourLabel(nightEnd)}`,
        w.length ? `${videoDaily.toFixed(1)} videos/day (${confirmedDaily.toFixed(1)} confirmed Reels/day)` : `${agFmtNum(actions.length)} interactions`,
        `${count(3)} saves · ${count(6)} story reactions`
      ],
      note: 'Threshold uses exact unrounded values. Just for fun.',
      chart: 'burst'
    },
    {
      id: 'peak', title: 'Peak hour',
      big: peak,
      sub: peakSub,
      lines: [
        wd.length ? `${AG_WEEK[wd[0][0]]} was busiest` : 'No weekday data',
        `${nightPct}% between ${agHourLabel(nightStart)} and ${agHourLabel(nightEnd)}`,
        weekends < actions.length ? `${(weekends * 5 / (2 * (actions.length - weekends))).toFixed(1)}× weekend vs weekday rate` : 'No weekday baseline',
        tiedHours.length > 1 ? `Tied hours: ${tiedHours.map(agHourLabel).join(', ')}` : ''
      ].filter(Boolean),
      note: `Local time in ${zone}. Click Explore for full 24h counts.`,
      chart: { hrs, tiedHours }
    },
    {
      id: 'reels', title: 'Total Reels Watched',
      big: reelSummary.displayValue,
      sub: 'Total Reels Watched',
      qualifier: reelSummary.qualifier,
      lines: [
        `${agFmtNum(reelSummary.confirmed)} confirmed Reels + ${agFmtNum(reelSummary.nonReelVideos)} non-Reel + ${agFmtNum(reelSummary.unclassified)} unclassified = ${agFmtNum(reelSummary.combined)} combined`,
        reelSummary.firstDate ? `${reelSummary.firstDate} → ${reelSummary.lastDate} (${coverageDays} days)` : 'No watch dates',
        w.length ? `Peak day · ${watchDays[0][0]} (${agFmtNum(watchDays[0][1])})` : '',
        watched.length ? `Most watched · ${alias(watched[0][0])}` : ''
      ].filter(Boolean),
      note: reelSummary.qualifier + '. Bars stack Confirmed Reels and Unclassified/non-Reel views.',
      chart: { stackedBars, isDailyWatch: useDailyWatch }
    },
    {
      id: 'sessions', title: 'Sessions',
      big: w.length ? agFmtNum(binge.length) : 'Unavailable',
      sub: 'long scroll sessions',
      lines: w.length ? [
        binge.length === scroll.length
          ? `All ${agFmtNum(scroll.length)} observed sessions met ≥10 views or ≥20 min`
          : `${agFmtNum(binge.length)} long of ${agFmtNum(scroll.length)} observed watch sessions`,
        `${scroll.filter(x => late(x.start)).length} started late at night`,
        `Longest · ${agDurHm(longest.span)} (${longest.n} views)`,
        `Most in one go · ${scroll.reduce((n, s) => Math.max(n, s.n), 0)} views`,
        `Modeled total · ${agDurHm(wt)} across ${coverageDays} days`
      ] : ['Watch history unavailable'],
      note: `Observed events grouped by >${gapMin}-min gap; duration is modeled.`
    },
    {
      id: 'time', title: 'Estimated activity time',
      big: selected.length ? agDurHm(totalSec) : 'Unavailable',
      sub: 'estimated activity time',
      lines: selected.length ? [
        `${agFmtNum(recordedActivityDays)} days with recorded activity (${agFmtNum(interactionDays)} with interactions)`,
        `${agFmtNum(app.length)} activity sessions · ${agDurHm(totalSec / recordedActivityDays)} per activity day`,
        `${agDurHm(app.reduce((n, s) => Math.max(n, s.sec), 0))} longest estimated session`,
        (beforeWatch.length && beforeWatchSpan > 0 && w.length && coverageDays > 0)
          ? `${agMins(agSessions(duringWatch, 10, 60).reduce((s, x) => s + x.sec, 0) / coverageDays)}/day during watch window vs ${agMins(agSessions(beforeWatch, 10, 60).reduce((s, x) => s + x.sec, 0) / beforeWatchSpan)}/day earlier`
          : `10-min break + 60 s/session across ${selectedSpan}`
      ] : ['Activity unavailable'],
      note: `Model estimate from ${selectedSpan} timestamps. Not OS screen time.`,
      chart: { wm: appMonthly }
    },
    {
      id: 'memories', title: 'Memories',
      big: 'Memories',
      sub: 'chronological milestones',
      lines: memLines.length ? memLines : ['No dated milestones in period'],
      note: `Chronological public milestones in ${zone}.`
    },
    {
      id: 'keepsake', title: 'Keepsake',
      big: actions.length ? agFmtNum(actions.length) : 'Unavailable',
      sub: 'total interactions',
      qualifier: `${selectedSpan} · ${zone}`,
      lines: keepsakeLines,
      note: `Public-safe yearbook summary${isDemo ? ' · Demo sample' : ''}. Chats excluded.`
    }
  ];

  if (!actions.length) {
    cards[2] = { ...cards[2], big: 'Unavailable', lines: ['No dated interactions here.'], note: 'Likes, comments, story reactions or saves are needed.' };
    cards[6] = { ...cards[6], big: 'Unavailable', lines: ['No dated interactions here.'], note: 'Likes, comments, story reactions or saves are needed.' };
  }
  if (publicStats.bad > 0) {
    cards[0].note = 'Partial public import. Some records were unreadable or skipped.';
  }

  return Object.freeze({
    isDemo: Boolean(isDemo),
    periodLabel,
    selectedSpan,
    zone,
    mask: Boolean(mask),
    partial: publicStats.bad > 0 || publicStats.budgetExceeded,
    totalPublicRecords: selected.length,
    totalInteractions: actions.length,
    interactionDays,
    recordedActivityDays,
    reelSummary,
    persona,
    personaWhy,
    peak,
    tiedHours,
    busy,
    bestStreak: best,
    activeDays: interactionDays,
    cards: Object.freeze(cards.map(c => Object.freeze({ ...c, lines: Object.freeze([...c.lines]) }))),
    explore: {
      topCreators: top.slice(0, 10).map(([name, pts]) => ({ label: alias(name), pts, breakdown: creatorParts(name) })),
      monthly: monthly.sort((a, b) => a[0].localeCompare(b[0])),
      hrs: Array.from({ length: 24 }, (_, h) => [h, new Map(hrs).get(h) || 0]),
      watchSpan: agSpan(w),
      coverageDays
    }
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AG_TITLES, agInclusiveDays, agComputeReelSummary, agBuildPublicModel, agLocalizeEvents, agSessions
  };
}
