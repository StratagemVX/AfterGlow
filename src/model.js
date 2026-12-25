// AfterGlow pure immutable recap model (public-only allowlist + separate private model)
'use strict';

const AG_TITLES = [
  'Cover', 'Interactions', 'Calendar', 'Creators', 'Saves', 'Personality',
  'Peak hour', 'Total Reels Watched', 'Sessions', 'Time', 'Memories', 'Keepsake'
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

  const topMap = new Map();
  for (const e of actions) {
    const k = who(e);
    if (!k) continue;
    if (!topMap.has(k)) topMap.set(k, { pts: 0, likes: 0, reactions: 0, saves: 0, comments: 0 });
    const rec = topMap.get(k);
    const wgt = [1, 1, 3, 2, 0, 0, 1][e.k];
    rec.pts += wgt;
    if (e.k === 0 || e.k === 1) rec.likes++;
    else if (e.k === 6) rec.reactions++;
    else if (e.k === 3) rec.saves++;
    else if (e.k === 2) rec.comments++;
  }
  const top = [...topMap.entries()].sort((a, b) => b[1].pts - a[1].pts).map(([k, rec]) => [k, rec.pts]);
  const creatorParts = (k) => {
    const rec = topMap.get(k);
    if (!rec) return '';
    const bits = [];
    if (rec.likes) bits.push(`♥ ${agFmtNum(rec.likes)}`);
    if (rec.reactions) bits.push(`✦ ${agFmtNum(rec.reactions)}`);
    if (rec.saves) bits.push(`⚑ ${agFmtNum(rec.saves)}`);
    if (rec.comments) bits.push(`💬 ${agFmtNum(rec.comments)}`);
    return bits.slice(0, 3).join(' · ') || `${agFmtNum(rec.pts)} pts`;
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

  const late = e => nightStart <= nightEnd ? (e.h >= nightStart && e.h < nightEnd) : (e.h >= nightStart || e.h < nightEnd);
  const nightRate = actions.filter(late).length / (actions.length || 1);
  const weekends = actions.filter(e => { const day = agWeekday(e.d); return day === 0 || day === 6; }).length;
  const scroll = agSessions(w, gapMin, 20);
  const longest = scroll.reduce((x, y) => (!x || y.span > x.span) ? y : x, null);
  const binge = scroll.filter(s => s.n >= 10 || (s.n >= 5 && s.span >= 1200));
  const app = agSessions(selected, 10, 60);
  const appMonthly = agRank(app, s => s.start.d.slice(0, 7), s => s.sec / 60).sort((a, b) => a[0].localeCompare(b[0]));
  const beforeWatch = w.length ? selected.filter(e => e.d < w[0].d) : [];
  const watchDays = agRank(w, e => e.d);
  const wm = agRank(w, e => e.d.slice(0, 7)).sort((a, b) => a[0].localeCompare(b[0]));
  const coverageDays = reelSummary.coverageDays;

  // B5: Personality rule distinguishes confirmed Reels from generic video activity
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
    ? `You averaged ${confirmedDaily.toFixed(1)} confirmed Reels a day across ${coverageDays} days.`
    : persona === 'Video Regular'
      ? `You averaged ${videoDaily.toFixed(1)} watched videos a day across ${coverageDays} days.`
      : persona === 'Night Owl'
        ? `${nightPct}% of your activity happened between ${agHourLabel(nightStart)} and ${agHourLabel(nightEnd)}.`
        : persona === 'Collector'
          ? `${savePct}% of your interactions were saving posts to revisit later (${agFmtNum(saves.length)} saves).`
          : persona === 'Social Butterfly'
            ? `${reactCommentPct}% of your activity was commenting and reacting to stories.`
            : persona === 'Conversationalist'
              ? `You wrote more comments (${agFmtNum(by(2).length)}) than likes (${agFmtNum(by(0).length)}).`
              : `${agFmtNum(actions.length)} total interactions spread across ${top.length} creators.`;

  const count = k => publicFound.has(k) ? agFmtNum(by(k).length) : '—';
  const periodLabel = period === 'Custom' ? `${since} – ${until}` : period;
  const activeDays = new Set(selected.map(e => e.d)).size;
  const wt = scroll.reduce((s, x) => s + x.sec, 0);
  const totalSec = app.reduce((s, x) => s + x.sec, 0);
  const peak = hrs.length ? agHourLabel(hrs[0][0]) : 'Unknown';
  const busy = monthly.length ? agMonthLabel(monthly[0][0]) : 'Unknown';
  const oldestSaveInPeriod = saves.length ? saves[0] : null; // B5: selected period only!
  const firstFollow = by(4)[0] || null;
  const firstConfirmedReel = w.find(e => e.watchClass === 'reel' || e.r) || null;
  const list = (q, n = 4) => q.slice(0, n).map(([x, y], i) => `${i + 1}   ${alias(x)}   ·   ${agFmtNum(y)}`);
  const memoryLine = (label, e) => e ? `${label} · ${e.d} ${e.time}${who(e) ? ' · ' + alias(who(e)) : ''}` : null;

  const heroBig = reelSummary.confirmed > 0
    ? reelSummary.displayValue
    : (reelSummary.combined > 0 ? agFmtNum(reelSummary.combined) : agFmtNum(actions.length || selected.length));
  const heroSub = reelSummary.confirmed > 0
    ? 'Total Reels Watched'
    : (reelSummary.combined > 0 ? 'Videos & Reels watched' : 'Activities in this period');
  const heroNote = reelSummary.confirmed > 0
    ? reelSummary.qualifier
    : (reelSummary.combined > 0 ? `${agFmtNum(reelSummary.combined)} watched videos & Reels recorded` : `${agFmtNum(actions.length || selected.length)} activities recorded`);

  const cards = [
    {
      id: 'cover', title: 'Cover',
      big: heroBig,
      sub: heroSub,
      qualifier: heroNote,
      lines: [
        isDemo ? 'DEMO · SAMPLE DATA' : '',
        `${agFmtNum(actions.length)} likes, saves & reactions`,
        reelSummary.combined ? `${agFmtNum(reelSummary.combined)} videos & Reels watched` : '',
        `${periodLabel} · ${zone}`,
        reelSummary.firstDate ? `${reelSummary.firstDate} → ${reelSummary.lastDate} (${reelSummary.coverageDays} days)` : ''
      ].filter(Boolean),
      note: isDemo ? 'Sample dataset · runs privately on your device' : 'Made on your device · zero uploads.',
      chart: 'burst'
    },
    {
      id: 'interactions', title: 'Interactions',
      big: actions.length ? agFmtNum(actions.length) : '—',
      sub: 'interactions',
      lines: [
        `Liked posts    ${count(0)}`,
        `Story reactions    ${count(6)}`,
        `Saved posts    ${count(3)}`,
        `Liked comments    ${count(1)}`,
        `Comments    ${count(2)}`
      ],
      note: 'All dated interactions found in your Instagram export.'
    },
    {
      id: 'calendar', title: 'Calendar',
      big: busy,
      sub: 'busiest month',
      lines: [
        `${agFmtNum(monthly[0]?.[1] || 0)} activities that month`,
        `${agFmtNum(daily.length)} active days`,
        `${best} days in a row`,
        `${top.length} creators reached`
      ],
      note: 'Likes, comments, saves and story reactions over the period.',
      chart: { daily, monthly }
    },
    {
      id: 'creators', title: 'Creators',
      big: top.length ? alias(top[0][0]) : '—',
      sub: 'your inner circle',
      lines: list(top, 10),
      creatorsList: top.slice(0, 10).map(([x, y], idx) => ({ rank: idx + 1, name: alias(x), pts: y, breakdown: creatorParts(x) })),
      note: 'Ranked by likes, story reactions, saves & comments. Private chats excluded.',
    },
    {
      id: 'saves', title: 'Saves',
      big: count(3),
      sub: 'posts saved for later',
      lines: [
        ...list(saved, 3),
        'Top month · ' + (saves.length ? agMonthLabel(agRank(saves, e => e.d.slice(0, 7))[0][0]) : '—'),
        'Oldest in period · ' + (oldestSaveInPeriod?.d || '—'),
        saves.length ? `${(saves.length / agInclusiveDays(saves[0].d, saves[saves.length - 1].d)).toFixed(1)} daily · one every ${(24 * agInclusiveDays(saves[0].d, saves[saves.length - 1].d) / saves.length).toFixed(1)} h` : ''
      ].filter(Boolean),
      note: 'Only saves in the selected period and present at export time.'
    },
    {
      id: 'personality', title: 'Personality',
      big: persona,
      sub: 'your Instagram style',
      qualifier: personaWhy,
      lines: [
        `${nightPct}% active between ${agHourLabel(nightStart)} and ${agHourLabel(nightEnd)}`,
        w.length ? `${videoDaily.toFixed(1)} videos/day watched` : `${agFmtNum(actions.length)} total interactions`,
        `${count(3)} saves · ${count(6)} story reactions`
      ],
      note: 'Based on your activity timestamps and interaction split.',
      chart: 'burst'
    },
    {
      id: 'peak', title: 'Peak hour',
      big: peak,
      sub: 'your peak hour',
      lines: [
        wd.length ? `${AG_WEEK[wd[0][0]]} was busiest` : 'No time data',
        `${Math.round(nightRate * 100)}% between ${agHourLabel(nightStart)} and ${agHourLabel(nightEnd)}`,
        weekends < actions.length ? `${(weekends * 5 / (2 * (actions.length - weekends))).toFixed(1)}× weekend vs weekday rate` : 'No weekday baseline'
      ],
      note: `Local time in ${zone}. Inner ring AM, outer ring PM.`,
      chart: { hrs }
    },
    {
      id: 'reels', title: heroSub,
      big: heroBig,
      sub: heroSub,
      qualifier: heroNote,
      lines: [
        reelSummary.combined ? `${agFmtNum(reelSummary.combined)} total watched entries` : 'No watch history in export',
        reelSummary.confirmed > 0 && reelSummary.unclassified > 0 ? `${agFmtNum(reelSummary.confirmed)} explicit Reels · ${agFmtNum(reelSummary.unclassified)} generic videos` : '',
        reelSummary.firstDate ? `${reelSummary.firstDate} → ${reelSummary.lastDate} (${coverageDays} days)` : '',
        w.length ? `Peak day · ${watchDays[0][0]} (${agFmtNum(watchDays[0][1])})` : '',
        watched.length ? `Most watched · ${alias(watched[0][0])}` : ''
      ].filter(Boolean),
      note: heroNote,
      chart: {
        wm: coverageDays > 0 && coverageDays <= 45 ? watchDays.slice().sort((a, b) => a[0].localeCompare(b[0])) : wm,
        isDailyWatch: coverageDays > 0 && coverageDays <= 45,
        reelMonthly: reelSummary.monthly
      }
    },
    {
      id: 'sessions', title: 'Sessions',
      big: w.length ? agFmtNum(binge.length) : '—',
      sub: 'long scroll sessions',
      lines: w.length ? [
        `${scroll.length} total watch sessions`,
        `${scroll.filter(x => late(x.start)).length} started late at night`,
        `Longest · ${agMins(longest.span)} (${longest.n} views)`,
        `Most in one go · ${scroll.reduce((n, s) => Math.max(n, s.n), 0)}`,
        `${agMins(wt / coverageDays)} daily average`,
        `${agMins(wt)} across ${coverageDays} days`
      ] : ['Watch history unavailable'],
      note: `Grouped by ${gapMin}-min quiet gaps between views.`
    },
    {
      id: 'time', title: 'Rhythm',
      big: selected.length ? agFmtNum(activeDays) : '—',
      sub: 'active days',
      lines: selected.length ? [
        `${agFmtNum(app.length)} total sessions · ≈ ${agMins(totalSec)}`,
        `${agMins(totalSec / activeDays)} per active day`,
        `${agMins(app.reduce((n, s) => Math.max(n, s.sec), 0))} longest session`,
        `${(app.length / activeDays).toFixed(1)} sessions per day`,
        w.length ? `${agMins(agSessions(selected.filter(e => e.d >= w[0].d && e.d <= w[w.length - 1].d), 10, 60).reduce((s, x) => s + x.sec, 0) / coverageDays)} daily during watch window` : '',
        beforeWatch.length ? `${agMins(agSessions(beforeWatch, 10, 60).reduce((s, x) => s + x.sec, 0) / agInclusiveDays(beforeWatch[0].d, beforeWatch[beforeWatch.length - 1].d))} daily earlier in period` : ''
      ].filter(Boolean) : ['Activity unavailable'],
      note: `Session pace across ${activeDays} active days.`,
      chart: { wm: appMonthly }
    },
    {
      id: 'memories', title: 'Memories',
      big: 'Memories',
      sub: 'milestones in this period',
      lines: [
        memoryLine('First', selected[0]),
        memoryLine('First follow', firstFollow),
        daily.length ? `Biggest day · ${daily.reduce((a, b) => b[1] > a[1] ? b : a).join(' · ')}` : null,
        memoryLine('First save', oldestSaveInPeriod),
        memoryLine('First Reel', firstConfirmedReel),
        memoryLine('Latest', selected[selected.length - 1])
      ].filter(Boolean),
      note: `Chronological public milestones in ${zone}.`
    },
    {
      id: 'keepsake', title: 'Keepsake',
      big: heroBig,
      sub: heroSub,
      qualifier: heroNote,
      lines: [
        `Likes:${count(0)}`,
        `Comments:${count(2)}`,
        `Saves:${count(3)}`,
        `Story reactions:${count(6)}`,
        `Top creator:${alias(top[0]?.[0])}`,
        `Busiest month:${busy}`,
        `Peak hour:${peak}`,
        `Active days:${agFmtNum(activeDays)}`,
        `Personality:${persona}`
      ],
      note: `${periodLabel} · ${isDemo ? 'DEMO SAMPLE · ' : ''}@the.suryaputraa`
    }
  ];

  if (!actions.length) {
    cards[2] = { ...cards[2], big: 'Unavailable', lines: ['No dated interactions here.'], note: 'Likes, comments, story reactions or saves are needed.' };
    cards[6] = { ...cards[6], big: 'Unavailable', lines: ['No dated interactions here.'], note: 'Likes, comments, story reactions or saves are needed.' };
    cards[11].lines[0] = 'Interaction days unavailable';
  }
  if (publicStats.bad > 0) {
    cards[0].note = 'Partial public import. Some records were unreadable or skipped.';
  }

  return Object.freeze({
    isDemo: Boolean(isDemo),
    periodLabel,
    zone,
    mask: Boolean(mask),
    partial: publicStats.bad > 0 || publicStats.budgetExceeded,
    totalPublicRecords: selected.length,
    totalInteractions: actions.length,
    reelSummary,
    persona,
    peak,
    busy,
    bestStreak: best,
    activeDays: daily.length,
    cards: Object.freeze(cards.map(c => Object.freeze({ ...c, lines: Object.freeze([...c.lines]) }))),
    explore: {
      topCreators: top.slice(0, 10).map(([name, pts]) => ({ label: alias(name), pts })),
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
