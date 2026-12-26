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
function agSecFmt(sec) {
  const s = Math.round(sec);
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60), rem = s % 60;
  if (m < 60) return rem ? `${m} min ${rem} s` : `${m} min`;
  const h = Math.floor(m / 60), rm = m % 60;
  return `${h} h ${rm} min`;
}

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
  } else if (opts.watchInOtherPeriod) {
    status = 'out-of-range';
    displayValue = 'Unavailable';
    numericTarget = null;
    qualifier = `No watch records in ${opts.periodLabel || 'this period'}`;
  } else if (opts.watchSourceSeen) {
    status = 'empty-file';
    displayValue = 'Unavailable';
    numericTarget = null;
    qualifier = 'Watch history file has no records in this period';
  } else {
    status = 'absent';
    displayValue = 'Unavailable';
    numericTarget = null;
    qualifier = 'Watch history is missing from this file';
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
function agBuildPublicModel({ publicEvents, publicFound, publicStats, duplicates, period, since, until, zone, ownerHandle, mask, gapMin, nightStart, nightEnd, isDemo, hasVerifiedWatchCoverage, watchSourceSeen }) {
  const localized = agLocalizeEvents(publicEvents, zone);
  const selected = localized.filter(e =>
    period === 'All time' ||
    (period === 'Custom' ? (e.d >= since && e.d <= until) : e.d.startsWith(period))
  );
  const archiveWatch = localized.filter(e => e.k === 8);
  const periodLabel = period === 'Custom' ? `${since} – ${until}` : period;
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
    watchInOtherPeriod: w.length === 0 && archiveWatch.length > 0,
    watchSourceSeen: Boolean(watchSourceSeen || publicFound.has(8)),
    periodLabel,
    watchDuplicates: duplicates[8] || 0,
    watchSkipped: 0
  });

  function agDurHm(sec) {
    const mins = Math.round(sec / 60);
    if (mins < 60) return mins + ' min';
    const h = Math.floor(mins / 60), m = mins % 60;
    return h + ' h ' + m + ' min';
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
  const allDaysSorted = [...new Set(selected.map(e => e.d))].sort();
  let recordedStreak = 0; let rPrev = -2; let rRun = 0;
  for (const d of allDaysSorted) {
    const n = agDayNum(d);
    rRun = n === rPrev + 1 ? rRun + 1 : 1;
    recordedStreak = Math.max(recordedStreak, rRun);
    rPrev = n;
  }

  const maxHrCount = hrs.length ? hrs[0][1] : 0;
  const tiedHours = maxHrCount ? hrs.filter(([, n]) => n === maxHrCount).map(([h]) => h).sort((a, b) => a - b) : [];

  const late = e => nightStart <= nightEnd ? (e.h >= nightStart && e.h < nightEnd) : (e.h >= nightStart || e.h < nightEnd);
  const nightRate = actions.filter(late).length / (actions.length || 1);
  const weekends = actions.filter(e => { const day = agWeekday(e.d); return day === 0 || day === 6; }).length;
  // A09 / P20 / P245: Divide by actual eligible weekend days & weekdays in the selected calendar span
  let eligibleWeekendDays = 0;
  let eligibleWeekdayDays = 0;
  const spanStartD = period === 'Custom' ? since : (selected.length ? selected[0].d : '');
  const spanEndD = period === 'Custom' ? until : (selected.length ? selected[selected.length - 1].d : '');
  if (spanStartD && spanEndD && spanStartD <= spanEndD) {
    const d0 = agDayNum(spanStartD), d1 = agDayNum(spanEndD);
    const totalCalDays = Math.min(3660, d1 - d0 + 1);
    for (let offset = 0; offset < totalCalDays; offset++) {
      const dow = new Date((d0 + offset) * 86400000).getUTCDay();
      if (dow === 0 || dow === 6) eligibleWeekendDays++;
      else eligibleWeekdayDays++;
    }
  }
  const hasWeekendRatio = eligibleWeekendDays > 0 && eligibleWeekdayDays > 0 && (actions.length - weekends) > 0;
  const weekendRatio = hasWeekendRatio
    ? (weekends / eligibleWeekendDays) / ((actions.length - weekends) / eligibleWeekdayDays)
    : null;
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

  const monthlySubtotals = new Map();
  for (const e of actions) {
    const ym = e.d.slice(0, 7);
    if (!monthlySubtotals.has(ym)) monthlySubtotals.set(ym, { total: 0, postLikes: 0, saves: 0, comments: 0, reactions: 0, commentLikes: 0 });
    const b = monthlySubtotals.get(ym);
    b.total++;
    if (e.k === 0) b.postLikes++;
    else if (e.k === 3) b.saves++;
    else if (e.k === 2) b.comments++;
    else if (e.k === 6) b.reactions++;
    else if (e.k === 1) b.commentLikes++;
  }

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
  const missingActions = [0, 1, 2, 3, 6].some(k => !publicFound.has(k));
  const interactionDays = daily.length;
  const recordedActivityDays = allDaysSorted.length;
  const selectedSpan = selected.length ? `${selected[0].d} → ${selected[selected.length - 1].d}` : periodLabel;
  const wt = scroll.reduce((s, x) => s + x.sec, 0);
  const totalSec = app.reduce((s, x) => s + x.sec, 0);
  const peak = !tiedHours.length ? 'Unavailable'
    : tiedHours.length === 1 ? agHourLabel(tiedHours[0])
      : `${tiedHours.length} hours tied`;
  const peakSub = tiedHours.length > 1
    ? tiedHours.slice(0, 3).map(agHourLabel).join(' · ') + (tiedHours.length > 3 ? '…' : '')
    : (tiedHours.length === 1 ? `1 hour peak (${agFmtNum(maxHrCount)} interactions from ${agHourLabel(tiedHours[0])})` : 'your peak hour');
  const busy = monthly.length ? agMonthLabel(monthly[0][0]) : 'Unavailable';
  const oldestSaveInPeriod = saves.length ? saves[0] : null; // B5: selected period only!
  const firstFollow = by(4)[0] || null;
  const firstConfirmedReel = w.find(e => e.watchClass === 'reel' || e.r) || null;
  const saveSpanDays = saves.length ? agInclusiveDays(saves[0].d, saves[saves.length - 1].d) : 0;
  const list = (q, n = 4) => q.slice(0, n).map(([x, y], i) => `${i + 1}   ${alias(x)}   ·   ${agFmtNum(y)}`);
  const biggestInteractionDay = daily.length ? daily.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;

  // Build chronologically sorted timeline items; omit minute-level clock time in public/masked view (P51)
  const memItems = [];
  if (selected.length) memItems.push({ t: selected[0].t, date: selected[0].d, label: 'First activity' });
  if (firstFollow) memItems.push({ t: firstFollow.t, date: firstFollow.d, label: 'First follow' });
  if (oldestSaveInPeriod) memItems.push({ t: oldestSaveInPeriod.t, date: oldestSaveInPeriod.d, label: 'First save' });
  if (firstConfirmedReel) memItems.push({ t: firstConfirmedReel.t, date: firstConfirmedReel.d, label: 'First confirmed Reel' });
  if (selected.length > 1) memItems.push({ t: selected[selected.length - 1].t, date: selected[selected.length - 1].d, label: 'Last recorded activity' });
  memItems.sort((a, b) => a.t - b.t);
  const memLines = memItems.map(x => `${x.date} · ${x.label}`);
  if (biggestInteractionDay) memLines.push(`${biggestInteractionDay[0]} · Busiest day (${agFmtNum(biggestInteractionDay[1])})`);

  const yearMatch = /^\d{4}$/.test(period) ? Number(period) : null;

  // Reconcile all 5 interaction types for Keepsake & Interactions (P16 / P26)
  const actionRows = [
    ['Post likes', 0],
    ['Saves', 3],
    ['Comments', 2],
    ['Story reactions', 6],
    ['Comment likes', 1]
  ];
  const interactionBreakdown = actionRows.map(([lbl, k]) => ({
    label: lbl,
    k,
    count: publicFound.has(k) ? by(k).length : null,
    display: count(k)
  }));
  const keepsakeLines = [
    ...actionRows.filter(([, k]) => publicFound.has(k)).map(([lbl, k]) => `${lbl}:${count(k)}`),
    `Interaction days:${agFmtNum(interactionDays)}`,
    `Recorded days:${agFmtNum(recordedActivityDays)}`,
    monthly.length ? `Busiest month / hour:${busy.split(' ')[0]} / ${peak}` : `Peak hour:${peak}`,
    top.length ? `Top alias:${alias(top[0][0])}` : '',
    reelSummary.firstDate ? `Watch span:${reelSummary.firstDate} to ${reelSummary.lastDate}` : '',
    selected.length ? `Estimated time:${agDurHm(totalSec)}` : '',
    persona !== 'Unknown' ? `Persona:${persona}` : '',
    `Period & zone:${selectedSpan} · ${zone}`
  ].filter(Boolean);

  const cards = [
    {
      id: 'cover', title: 'Cover', badge: 'COUNTED', eligible: selected.length > 0,
      big: yearMatch ? String(yearMatch) : periodLabel,
      sub: actions.length ? `${agFmtNum(actions.length)} recorded interactions` : (reelSummary.confirmed > 0 ? `${agFmtNum(reelSummary.confirmed)} confirmed Reels` : `${agFmtNum(selected.length)} recorded items`),
      qualifier: actions.length ? (missingActions ? 'Recorded from available categories' : 'A year on Instagram') : reelSummary.qualifier,
      lines: [
        isDemo ? 'DEMO · SAMPLE DATA' : '',
        reelSummary.confirmed > 0 ? `${agFmtNum(reelSummary.confirmed)} confirmed Reels watched` : 'Watch history unavailable',
        `${selectedSpan} · ${zone}`
      ].filter(Boolean),
      note: publicStats.bad > 0
        ? 'Partial public import. Some records were unreadable or skipped.'
        : (isDemo ? 'Sample dataset · processed offline.' : 'Processed locally on this device · zero uploads.'),
      chart: 'sun'
    },
    {
      id: 'interactions', title: 'Interactions', badge: 'COUNTED', eligible: publicFound.has(0) || publicFound.has(1) || publicFound.has(2) || publicFound.has(3) || publicFound.has(6),
      big: actions.length ? agFmtNum(actions.length) : 'Unavailable',
      sub: missingActions ? 'recorded interactions from available categories' : 'recorded interactions',
      lines: actionRows.map(([lbl, k]) => `${lbl}:${count(k)}`),
      breakdown: interactionBreakdown,
      note: 'Likes, saves, comments, story reactions and comment likes in period.'
    },
    {
      id: 'calendar', title: 'Calendar', badge: 'COUNTED', eligible: actions.length > 0,
      big: monthly.length ? AG_MONTHS[+monthly[0][0].slice(5, 7) - 1] : 'Unavailable',
      sub: monthly.length ? `${agFmtNum(monthly[0][1])} interactions` : 'busiest month',
      qualifier: `${agFmtNum(interactionDays)} days with interactions`,
      lines: [
        `${agFmtNum(interactionDays)} days with interactions`,
        `${agFmtNum(recordedActivityDays)} days with recorded activity`,
        `${best} day interaction streak · ${recordedStreak} day recorded streak`,
        `${top.length} creators reached`
      ],
      note: `Based on recorded actions across ${selectedSpan}.`,
      chart: { daily, monthly, year: yearMatch, uniqueCreators: top.length, monthlySubtotals: [...monthlySubtotals.entries()] }
    },
    {
      id: 'creators', title: 'Creators', badge: 'DERIVED', eligible: top.length > 0,
      big: top.length ? alias(top[0][0]) : 'Unavailable',
      sub: 'led the list.',
      lines: top.slice(0, 5).map(([x, y]) => `${alias(x)}:${agFmtNum(y)} pts`),
      creatorsList: top.slice(0, 10).map(([x, y], idx) => ({
        rank: idx + 1,
        name: alias(x),
        pts: y,
        breakdown: creatorParts(x),
        groups: [topMap.get(x).postLikes, topMap.get(x).commentLikes + topMap.get(x).comments, topMap.get(x).reactions, topMap.get(x).saves].filter(Boolean).length
      })),
      note: mask ? 'Public activity only. Names hidden.' : 'Public activity only. Real handles shown.',
    },
    {
      id: 'saves', title: 'Saves', badge: 'COUNTED', eligible: publicFound.has(3),
      big: count(3),
      sub: 'posts saved',
      qualifier: actions.length && publicFound.has(3) ? `${((saves.length * 100) / actions.length).toFixed(1)}% of your interactions` : 'No saved posts recorded',
      lines: [
        `First save in period · ${oldestSaveInPeriod?.d || 'Unavailable'}`,
        saves.length ? `Busiest month · ${agMonthLabel(agRank(saves, e => e.d.slice(0, 7))[0][0])}` : '',
        ...list(saved, 3)
      ].filter(Boolean),
      note: 'Saved records present at export time within selected dates.',
      chart: 'bookmarks'
    },
    {
      id: 'personality', title: 'Personality', badge: 'PLAYFUL', eligible: persona !== 'Unknown',
      big: persona,
      sub: personaWhy,
      qualifier: 'Just for fun',
      lines: [
        w.length ? `${agFmtNum(reelSummary.confirmed)} Reel views across ${coverageDays} days.` : `${agFmtNum(actions.length)} recorded interactions.`,
        reelSummary.firstDate ? `${reelSummary.firstDate} to ${reelSummary.lastDate}` : selectedSpan
      ],
      note: 'Threshold uses exact unrounded values. Just for fun.',
      chart: 'corners'
    },
    {
      id: 'peak', title: 'Peak hour', badge: 'COUNTED', eligible: actions.length > 0,
      big: peak,
      sub: peakSub,
      lines: [
        wd.length ? `${AG_WEEK[wd[0][0]]} was busiest` : 'No weekday data',
        `${nightPct}% between ${agHourLabel(nightStart)} and ${agHourLabel(nightEnd)}`,
        weekendRatio !== null ? `${weekendRatio.toFixed(1)}× weekend vs weekday rate` : 'No comparison',
        tiedHours.length > 1 ? `Tied hours: ${tiedHours.map(agHourLabel).join(', ')}` : ''
      ].filter(Boolean),
      note: `Local time in ${zone}.`,
      chart: { hrs, tiedHours }
    },
    {
      id: 'reels', title: 'Watch history', badge: reelSummary.status === 'recorded' ? 'COUNTED' : 'PARTIAL YEAR', eligible: w.length > 0 || publicFound.has(8),
      big: reelSummary.displayValue,
      sub: reelSummary.numericTarget !== null ? 'confirmed Reel views' : reelSummary.qualifier,
      qualifier: reelSummary.firstDate ? `${reelSummary.firstDate} to ${reelSummary.lastDate} · ${coverageDays} days` : reelSummary.qualifier,
      lines: [
        `Confirmed Reels:${agFmtNum(reelSummary.confirmed)}`,
        `Other videos:${agFmtNum(reelSummary.nonReelVideos)}`,
        `Unresolved:${agFmtNum(reelSummary.unclassified)}`,
        `Recorded views:${agFmtNum(reelSummary.combined)}`
      ],
      note: reelSummary.qualifier,
      chart: { stackedBars, isDailyWatch: useDailyWatch, totals: reelSummary }
    },
    {
      id: 'sessions', title: 'Viewing sessions', badge: 'ESTIMATED', eligible: w.length > 0,
      big: w.length ? agFmtNum(scroll.length) : 'Unavailable',
      sub: w.length ? 'groups of watched videos' : 'Watch history unavailable',
      qualifier: w.length ? (binge.length === scroll.length ? `${scroll.length ? Math.round(w.length / scroll.length) : 0} views/group · All ${agFmtNum(binge.length)} qualify as long` : `${agFmtNum(binge.length)} long of ${agFmtNum(scroll.length)} groups`) : '',
      lines: w.length ? [
        `${agFmtNum(w.length)} views across ${coverageDays} days · ${agSecFmt(wt)} modeled`,
        `A gap over ${gapMin} minutes starts a new group.`,
        `Longest · ${agSecFmt(longest.span)} (${longest.n} views) · ${scroll.filter(x => late(x.start)).length} late`,
        reelSummary.firstDate ? `${reelSummary.firstDate} to ${reelSummary.lastDate}` : ''
      ].filter(Boolean) : ['Watch history unavailable'],
      note: `Estimated from gaps > ${gapMin} min.`,
      chart: 'dots'
    },
    {
      id: 'time', title: 'Estimated activity time', badge: 'ESTIMATED', eligible: selected.length > 0,
      big: selected.length ? agDurHm(totalSec) : 'Unavailable',
      sub: selected.length ? `About ${agFmtNum(Math.round(totalSec / 60 / Math.max(1, recordedActivityDays)))} min per active day` : 'Activity unavailable',
      qualifier: selected.length ? `${agFmtNum(Math.round(totalSec / 60))} minutes across ${agFmtNum(recordedActivityDays)} days.` : '',
      lines: selected.length ? [
        'Estimate from recorded activity.',
        `${agFmtNum(app.length)} activity sessions (10-min break + 60 s).`,
        (beforeWatch.length && beforeWatchSpan > 0 && w.length && coverageDays > 0)
          ? `${agSecFmt(agSessions(duringWatch, 10, 60).reduce((s, x) => s + x.sec, 0) / coverageDays)}/day during watch window vs ${agSecFmt(agSessions(beforeWatch, 10, 60).reduce((s, x) => s + x.sec, 0) / beforeWatchSpan)}/day earlier`
          : `${agFmtNum(interactionDays)} interaction days · ${agFmtNum(recordedActivityDays)} recorded days`
      ] : ['Activity unavailable'],
      note: `Model estimate in ${zone}. Not OS screen time.`,
      chart: 'stripes'
    },
    {
      id: 'memories', title: 'Memories', badge: 'COUNTED', eligible: memLines.length > 0,
      big: 'Firsts and lasts',
      sub: 'chronological milestones',
      lines: memLines.length ? memLines : ['No dated milestones in period'],
      note: `Sorted chronologically in ${zone}.`
    },
    {
      id: 'keepsake', title: 'Keepsake', badge: 'SUMMARY', eligible: selected.length > 0,
      big: actions.length ? agFmtNum(actions.length) : agFmtNum(selected.length),
      sub: actions.length ? 'recorded interactions' : 'recorded items',
      qualifier: periodLabel,
      lines: keepsakeLines,
      note: `Public-safe yearbook summary${isDemo ? ' · Demo sample' : ''}. Chats excluded.`
    }
  ];

  return Object.freeze({
    isDemo: Boolean(isDemo),
    periodLabel,
    selectedSpan,
    zone,
    mask: Boolean(mask),
    partial: publicStats.bad > 0 || publicStats.budgetExceeded,
    missingActions,
    watchInOtherPeriod: w.length === 0 && archiveWatch.length > 0,
    archiveWatchSpan: archiveWatch.length ? `${archiveWatch[0].d} → ${archiveWatch[archiveWatch.length - 1].d}` : null,
    totalPublicRecords: selected.length,
    totalInteractions: actions.length,
    interactionDays,
    recordedActivityDays,
    reelSummary,
    persona,
    personaWhy,
    peak,
    tiedHours,
    weekendRatio,
    busy,
    bestStreak: best,
    recordedStreak,
    activeDays: interactionDays,
    cards: Object.freeze(cards.map(c => Object.freeze({ ...c, lines: Object.freeze([...c.lines]) }))),
    explore: {
      topCreators: top.slice(0, 10).map(([name, pts]) => ({ label: alias(name), pts, breakdown: creatorParts(name) })),
      monthly: monthly.sort((a, b) => a[0].localeCompare(b[0])),
      monthlySubtotals: [...monthlySubtotals.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      hrs: Array.from({ length: 24 }, (_, h) => [h, new Map(hrs).get(h) || 0]),
      watchSpan: agSpan(w),
      coverageDays
    }
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AG_TITLES, agInclusiveDays, agComputeReelSummary, agBuildPublicModel, agLocalizeEvents, agSessions, agSecFmt
  };
}
