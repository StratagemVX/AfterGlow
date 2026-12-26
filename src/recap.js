function configure() {
  discardOutput()
  lastCounter = ''
  maskedCards = null
  $('mask').checked = true
  panels = []
  $('viewer').querySelector('canvas').removeAttribute('aria-label')
  $('gallery').replaceChildren()
  $('insights').replaceChildren()
  $('methods').replaceChildren()
  $('headline').replaceChildren()
  cards = null
  page('setup')
  let pub = events.filter((e) => e.k !== 13)
  $('audit').innerHTML =
    '<details><summary>' +
    N(pub.length) +
    ' public records · ' +
    span(pub) +
    ' · Data report</summary><p>' +
    [...found].filter((k) => k !== 13).length +
    ' / 13 public categories · ' +
    duplicates.slice(0, 13).reduce((a, b) => a + b, 0) +
    ' repeated rows removed</p>' +
    names
      .slice(0, 13)
      .map((x, i) => {
        let a = pub.filter((e) => e.k === i)
        return (
          '<div class="row line"><b>' +
          x +
          '</b><small>' +
          (a.length ? N(a.length) + ' · ' + span(a) : 'Unavailable') +
          '</small></div>'
        )
      })
      .join('') +
    '</details>' +
    (stats.bad
      ? '<b>Partial results. ' +
        N(stats.bad) +
        ' records or files unreadable, oversized or missing dates.</b>'
      : '')
  filter()
}
function filter() {
  $('identity').hidden = !$('dm').checked
  let p = $('period').value
  $('dates').hidden = p !== 'Custom'
  $('minutes').value = $('gap').value
  selected = events.filter(
    (e) =>
      (e.k !== 13 || $('dm').checked) &&
      (p === 'All time' ||
        (p === 'Custom'
          ? e.d >= $('since').value && e.d <= $('until').value
          : e.d.startsWith(p))),
  )
  $('ready').innerHTML =
    '<p>' +
    N(selected.filter((e) => e.k !== 13).length) +
    ' dated records in this period</p>'
  let err =
    p === 'Custom' &&
    (!$('since').value ||
      !$('until').value ||
      $('since').value > $('until').value)
      ? 'Choose valid start and end dates.'
      : !selected.some((e) => e.k !== 13)
        ? 'No dated records here. Try another period.'
        : $('night').value === $('dawn').value
          ? 'Choose different night start and end hours.'
          : ''
  if (err) $('ready').textContent = err
  else if (!selected.some((e) => e.k !== 13))
    $('ready').textContent =
      'Only private chat records in this period. Open Details to see counts. Public cards will have no data.'
  $('unwrap').disabled = !!err
  showCount()
}
$('setup').onchange = (e) => {
  if (e.target === $('zone')) {
    let prev = $('period').value,
      lo = $('since').value,
      hi = $('until').value
    localize()
    if ([...$('period').options].some((o) => o.value === prev))
      $('period').value = prev
    if (prev === 'Custom') {
      $('since').value = lo
      $('until').value = hi
    }
    configure()
  } else filter()
}
$('gap').oninput = () => ($('minutes').value = $('gap').value)
function rank(a, fn, weight = () => 1) {
  let m = new Map()
  for (let e of a) {
    let k = fn(e)
    if (k !== '' && k != null) m.set(k, (m.get(k) || 0) + weight(e))
  }
  return [...m].sort((a, b) => b[1] - a[1])
}
function sessions(a, gap, tail) {
  let out = [],
    s
  for (let e of a) {
    if (
      !s ||
      (gap === 10 && tail === 60
        ? e.t - s.end >= gap * 60000
        : e.t - s.end > gap * 60000)
    ) {
      s = { start: e, end: e.t, n: 0 }
      out.push(s)
    }
    s.end = e.t
    s.n++
    s.span = (s.end - s.start.t) / 1000
    s.sec =
      s.span +
      (tail === 60 ? 60 : s.n === 1 ? 20 : Math.min(45, s.span / (s.n - 1)))
  }
  return out
}
const sum = (a) => a.reduce((s, x) => s + x.sec, 0),
  mins = (x) => Math.round(x / 60) + ' min',
  weekday = (e) => new Date(e.d).getUTCDay(),
  week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
  month = (d) => months[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4)
let maskedCards = null,
  cards,
  index = 0,
  timer,
  paused,
  include,
  privateView = false,
  periodLabel
function build(replay = true) {
  filter()
  cancelAnimationFrame(counterFrame)
  if ($('unwrap').disabled) return
  let a = selected.filter((e) => e.k !== 13),
    by = (k) => a.filter((e) => e.k === k),
    actions = a.filter((e) => [0, 1, 2, 3, 6].includes(e.k)),
    w = by(8),
    r = w.filter((e) => e.r),
    saves = by(3),
    ch = selected.filter((e) => e.k === 13),
    base = actions
  let owner = handle($('me').value),
    who = (e) => (e.a !== owner ? e.a : ''),
    top = rank(actions, who, (e) => [1, 1, 3, 2, 0, 0, 1][e.k]),
    saved = rank(saves, who),
    watched = rank(w, who),
    privateList = rank(ch, who)
  const aliases = new Map()
  function alias(x) {
    if (!x) return 'Unavailable'
    if (!$('mask').checked) return '@' + x
    if (!aliases.has(x)) aliases.set(x, 'Creator ' + (aliases.size + 1))
    return aliases.get(x)
  }
  let list = (q, n = 4) =>
    q
      .slice(0, n)
      .map(([x, y], i) => i + 1 + '   ' + alias(x) + '   ·   ' + N(y))
  let reelMonth = new Map(rank(r, (e) => e.d.slice(0, 7)))
  let monthly = rank(base, (e) => e.d.slice(0, 7)),
    daily = rank(base, (e) => e.d).sort(),
    hrs = rank(base, (e) => e.h),
    wd = rank(base, weekday),
    best = 0,
    prev = -2,
    run = 0
  for (let [d] of daily) {
    let n = dayNum(d)
    run = n === prev + 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = n
  }
  let start = +$('night').value,
    end = +$('dawn').value,
    late = (e) =>
      start <= end ? e.h >= start && e.h < end : e.h >= start || e.h < end,
    nightRate = base.filter(late).length / (base.length || 1),
    weekends = base.filter((e) => [0, 6].includes(weekday(e))).length
  let scroll = sessions(w, +$('gap').value, 20),
    longest = scroll.reduce((x, y) => (!x || y.span > x.span ? y : x), null),
    binge = scroll.filter((s) => s.n >= 10 || (s.n >= 5 && s.span >= 1200)),
    app = sessions(a, 10, 60),
    peak = hrs.length ? hour(hrs[0][0]) : 'Unknown',
    busy = monthly.length ? month(monthly[0][0]) : 'Unknown'
  let beforeWatch = w.length ? a.filter((e) => e.d < w[0].d) : []
  let appMonthly = rank(
    app,
    (s) => s.start.d.slice(0, 7),
    (s) => s.sec / 60,
  ).sort()
  let persona = !a.length
    ? 'Unknown'
    : r.length / days(w) >= 40
      ? 'Reels Regular'
      : !base.length
        ? 'Unknown'
        : nightRate >= 0.25
          ? 'Night Owl'
          : saves.length >= actions.length * 0.2 && saves.length
            ? 'Collector'
            : by(2).length > by(0).length
              ? 'Conversationalist'
              : 'Explorer'
  let count = (k) => (found.has(k) ? N(by(k).length) : '—'),
    watchDays = rank(w, (e) => e.d),
    wm = rank(w, (e) => e.d.slice(0, 7)).sort(),
    old = saves[0],
    key = $('period').value
  periodLabel =
    key === 'Custom' ? $('since').value + ' – ' + $('until').value : key
  let memory = (e) =>
    e
      ? [
          e.d + '  ·  ' + e.time,
          names[e.k] + (who(e) ? '   ' + alias(who(e)) : ''),
        ]
      : ['Unavailable']
  const report = summary(w)
  let active = new Set(a.map((e) => e.d)).size,
    wt = sum(scroll),
    total = sum(app),
    reelVal = report.label
  cards = []
  function card(big, sub, lines, note, chart) {
    cards.push({ big, sub, lines, note, chart })
  }
  card(
    reelVal,
    'Total Reels Watched',
    [
      report.note,
      span(w),
      N(a.length) + ' activity records · ' + $('zone').value,
    ],
    'Recorded views include identifiable rewatches.',
    'burst',
  )
  card(
    actions.length ? N(actions.length) : '—',
    'interactions',
    [0, 6, 3, 1, 2].map((k) => names[k] + '    ' + count(k)),
    'Based on exported interactions. A dash means unavailable.',
  )
  card(
    busy,
    'busiest month',
    [
      N(monthly[0]?.[1] || 0) + ' activities that month',
      N(daily.length) + ' active days',
      best + ' days in a row',
      top.length + ' creators reached',
    ],
    'Based on dated likes, comments, saves and story responses.',
    { daily, monthly },
  )
  card(
    top.length ? alias(top[0][0]) : 'Unknown',
    'your inner circle',
    list(top, 10),
    'Like or reaction +1, save +2, comment +3. Private chats never appear in exports.',
  )
  card(
    count(3),
    'posts saved for later',
    [
      ...list(saved, 3),
      'Top month · ' +
        (saves.length ? month(rank(saves, (e) => e.d.slice(0, 7))[0][0]) : '—'),
      'First in period · ' + (old?.d || '—'),
      saves.length
        ? (saves.length / days(saves)).toFixed(1) +
          ' daily · one every ' +
          ((24 * days(saves)) / saves.length).toFixed(1) +
          ' h'
        : '',
    ],
    'Only saves present at export time are counted.',
  )
  card(
    persona,
    'your scroll personality',
    [
      Math.round(100 * nightRate) + '% late at night',
      w.length
        ? (w.length / days(w)).toFixed(1) + ' videos per day'
        : 'Watch rate unavailable',
      count(3) + ' saves',
    ],
    'Playful label based on your recorded activity.',
    'burst',
  )
  card(
    peak,
    'your peak hour',
    [
      wd.length ? week[wd[0][0]] + ' was busiest' : 'No time data',
      Math.round(nightRate * 100) +
        '% between ' +
        hour(start) +
        ' and ' +
        hour(end),
      weekends < base.length
        ? ((weekends * 5) / (2 * (base.length - weekends))).toFixed(1) +
          '× weekend vs weekday rate'
        : 'No weekday baseline',
    ],
    'Local time in ' + $('zone').value + '. Inner ring AM, outer PM.',
    { hrs },
  )
  card(
    reelVal,
    'Total Reels Watched',
    [
      report.note,
      span(w),
      N(w.length) +
        ' views · ' +
        N(report.other) +
        ' other · ' +
        N(report.unknown) +
        ' unknown',
      w.length ? 'Peak · ' + watchDays[0].join(' / ') : '',
      watched.length ? 'Most watched · ' + alias(watched[0][0]) : '',
    ],
    'Monthly totals · light sections show confirmed Reel views.',
    { wm, reelMonth },
  )
  card(
    w.length ? N(binge.length) : '—',
    'long scrolls · estimate',
    w.length
      ? [
          scroll.length + ' scrolling sessions',
          scroll.filter((x) => late(x.start)).length + ' started late at night',
          'Longest · ' + mins(longest.span) + ' / ' + longest.n + ' views',
          'Most in one go · ' + scroll.reduce((n, s) => Math.max(n, s.n), 0),
          mins(wt / days(w)) + ' daily average',
          mins(wt) + ' across ' + days(w) + ' days',
          '≈ ' + mins((wt * 365) / days(w)) + ' at this pace per year',
        ]
      : ['Watch history unavailable'],
    'Includes all watched videos. Break after ' +
      $('gap').value +
      ' min. Annual projection assumes the same daily rate.',
  )
  card(
    a.length ? N(Math.round(total / 60)) : '—',
    'minutes · estimate',
    a.length
      ? [
          N(app.length) + ' sessions on ' + active + ' days',
          mins(total / active) + ' per active day',
          mins(app.reduce((n, s) => Math.max(n, s.sec), 0)) +
            ' longest session',
          (app.length / active).toFixed(1) + ' sessions per active day',
          w.length
            ? mins(
                sum(
                  sessions(
                    a.filter((e) => e.d >= w[0].d && e.d <= w.at(-1).d),
                    10,
                    60,
                  ),
                ) / days(w),
              ) + ' daily in watch window'
            : '',
          beforeWatch.length
            ? mins(sum(sessions(beforeWatch, 10, 60)) / days(beforeWatch)) +
              ' daily before watch history'
            : '',
        ]
      : ['Activity unavailable'],
    'Estimated from timestamps with a 10-minute break. Actual screen time is unknown.',
    { wm: appMonthly },
  )
  const milestones = [
    ['First activity', a[0]],
    ['First follow', by(4)[0]],
    ['First save', old],
    ['First Reel', r[0]],
    ['Busiest day', daily.length ? { d: rank(base, (e) => e.d)[0][0] } : null],
    ['Latest activity', a.at(-1)],
  ]
    .filter((x) => x[1])
    .sort((a, b) => a[1].d.localeCompare(b[1].d))
  card(
    'Memories',
    'Recorded milestones',
    milestones.map(([label, e]) => e.d + '  ' + (e.time || '') + '  ' + label),
    'Only the selected records in ' + $('zone').value + '.',
  )

  card(
    reelVal,
    'Total Reels Watched',
    [
      daily.length + ' active days  /  ' + busy,
      'Likes ' + count(0) + '   ·   Comments ' + count(2),
      'Saves ' + count(3) + '   ·   Stories reacted ' + count(6),
      'Top creator   ' + alias(top[0]?.[0]),
      peak + '   /   ' + persona,
      report.note,
      'App time ≈ ' + (a.length ? mins(total) : '—'),
    ],
    report.note + ' · ' + span(w),
  )

  if (!actions.length) {
    for (let i of [2, 6])
      cards[i] = {
        big: 'Unavailable',
        sub: titles[i],
        lines: ['No dated interactions here.'],
        note: 'Likes, comments, story reactions or saves are needed.',
      }
    cards[11].lines[0] = 'Interaction days unavailable'
    cards[11].lines[4] = persona
  }
  if (!w.length)
    cards[7].note =
      'No dated watch records in this period. Try another range or include watch history in your export.'
  if (!a.length) {
    cards[5].lines = ['No non-chat activity']
    cards[5].chart = null
  }
  cards = Object.freeze(
    cards.map((card) =>
      Object.freeze({ ...card, lines: Object.freeze(card.lines) }),
    ),
  )
  if ($('mask').checked) maskedCards = cards
  if (replay) {
    $('reduce').checked = $('still').checked || motion.matches
    include = titles.map(() => true)
    page('pack')
    privateView = false
  }
  $('headline').innerHTML =
    '<section class=stat>' +
    watchText(w) +
    '</section>' +
    (stats.bad ? 'Partial export · some records skipped' : '')
  $('methods').innerHTML =
    '<p>Activity includes post and comment likes, comments, saves and story responses. Rankings ignore your entered username. Peak times and streaks use dated interactions only. Month totals below use your chosen time zone.</p><p>Reels require a dedicated watch category, Reel or Clips type, or Reel URL. Combined history includes other videos. Distinct timestamps count again. Matching files and repeated public rows are skipped. Watch events are matched by view IDs or by media and time when available. Chat duplicates match on thread, sender and millisecond. Indistinguishable messages can merge. Two indistinguishable watches can merge. Missing categories and partial exports can undercount.</p><p>A scroll ends after more than ' +
    $('gap').value +
    ' quiet minutes. We add the mean interval up to 45 seconds for a final view, or 20 seconds for a single view. A long scroll means 10 views, or 5 views spanning at least 20 minutes excluding that allowance. The longest binge excludes that allowance. App time groups non-chat events less than 10 minutes apart, adding one minute per session. Passive browsing can be missed.</p><p>Personality rules in order — 40+ confirmed Reels per calendar day of watch history, 25% late activity, 20% saves, more comments than post likes, otherwise Explorer.</p><h3>Monthly activity / video views</h3>' +
    [...new Set([...monthly, ...wm].map((x) => x[0]))]
      .sort()
      .map(
        (x) =>
          month(x) +
          ' · ' +
          (new Map(monthly).get(x) || '—') +
          ' / ' +
          (new Map(wm).get(x) || '—'),
      )
      .join('<br>') +
    '<details><summary>Daily activity</summary>' +
    daily.map((x) => x.join(' · ')).join('<br>') +
    '</details>'
  $('gallery').replaceChildren()
  cards.forEach((c, i) => {
    let box = document.createElement('div')
    box.className = 'item'
    box.innerHTML =
      '<button class=poster aria-label="Open ' +
      titles[i] +
      '" data-action="play(' +
      i +
      ')"><canvas width=540 height=960></canvas></button><div class=row><label><input type=checkbox ' +
      (include[i] ? 'checked' : '') +
      ' data-include="' +
      i +
      '"> ' +
      titles[i] +
      '</label><button data-action="saveOne(' +
      i +
      ')">PNG ↓</button></div>'
    if ([2, 3, 6, 7, 8, 9].includes(i)) {
      let btn = document.createElement('button')
      btn.textContent = i === 3 ? 'Public & private details' : 'View breakdown'
      btn.onclick = () =>
        detail(
          i === 3
            ? 'Creators'
            : i === 6
              ? 'Hours'
              : i === 7 || i === 8
                ? 'Watch history'
                : 'Months',
        )
      box.append(btn)
    }
    $('gallery').append(box)
    draw(box.querySelector('canvas'), i)
    box
      .querySelector('.poster')
      .setAttribute(
        'aria-label',
        'Open ' +
          titles[i] +
          '. ' +
          box.querySelector('canvas').getAttribute('aria-label'),
      )
  })
  let monthlyRows = new Map()
  for (let e of a) {
    let m = e.d.slice(0, 7)
    if (!monthlyRows.has(m))
      monthlyRows.set(
        m,
        names.map(() => 0),
      )
    monthlyRows.get(m)[e.k]++
  }
  let times = new Map(appMonthly)

  let rows = [...monthlyRows].map(([m, v]) => [
    month(m),
    [0, 1, 2, 3, 6, 8]
      .map((k) => names[k] + ' ' + (found.has(k) ? N(v[k]) : '—'))
      .join(' · ') +
      ' · Estimated time ' +
      Math.round(times.get(m) || 0) +
      ' min',
    v[0] + v[1] + v[2] + v[3] + v[6],
  ])
  let people = new Map()
  for (let e of actions) {
    if (!who(e)) continue
    if (!people.has(e.a))
      people.set(
        e.a,
        names.map(() => 0),
      )
    people.get(e.a)[e.k]++
  }
  let creators = top.slice(0, 10).map(([name, n]) => {
    let v = people.get(name)
    return [
      alias(name) + ' · ' + n + ' points',
      v[0] +
        v[1] +
        ' likes · ' +
        v[2] +
        ' comments · ' +
        v[3] +
        ' saves · ' +
        v[6] +
        ' story responses',
    ]
  })
  let threads = new Map(),
    self = $('sender').value
  for (let e of ch) {
    if (!threads.has(e.a))
      threads.set(e.a, {
        days: new Set(),
        n: 0,
        own: 0,
        known: 0,
        pair: e.pair,
      })
    let d = threads.get(e.a)
    d.n++
    d.days.add(e.d)
    if (e.sender && d.pair.includes(e.sender)) d.known++
    if (e.sender === self) d.own++
  }
  let priv = Array.from(threads.entries())
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, 100)
    .map(([thread, d], i) => {
      let can = self && d.pair.includes(self) && new Set(d.pair).size === 2
      let label = can
        ? d.pair.find((x) => x !== self)
        : thread.replace(/_\d+$/, '')
      return [
        label + ' · ' + N(d.n) + ' messages',
        d.days.size +
          (d.days.size === 1 ? ' chat day · ' : ' chat days · ') +
          (can && d.known === d.n
            ? Math.round((d.own * 100) / d.n) + '% from you'
            : 'Sender share unavailable'),
      ]
    })
  panels = {
    Overview: [
      ['Period', periodLabel + ' · ' + $('zone').value],
      ['Public records', N(a.length) + ' · ' + span(a)],
      ['Interactions', actions.length ? N(actions.length) : 'Unavailable'],
      ['Strongest streak', best ? best + ' days' : 'Unavailable'],
      [
        'Playful label',
        persona +
          ' · ' +
          {
            'Reels Regular': 'At least 40 daily confirmed Reel views',
            'Night Owl': 'At least 25% late-night activity',
            Collector: 'Saves make up at least 20%',
            Conversationalist: 'More comments than post likes',
            Explorer: 'No stronger rule matched',
            Unknown: 'Too few records',
          }[persona],
      ],
      ...names
        .slice(0, 13)
        .map((name, k) => [name, count(k) + ' · ' + span(by(k))]),
    ],
    Months: rows,
    Creators: creators,
    Hours: seq(24).map((h) => [
      hour(h),
      base.length ? N(new Map(hrs).get(h) || 0) + ' activities' : 'Unavailable',
    ]),
    'Watch history': w.length
      ? [
          [
            N(w.length) + ' combined views',
            span(w) + ' · ' + days(w) + ' calendar days',
          ],
          [
            'Confirmed Reels',
            reelVal + ' · ' + (w.length - r.length) + ' without Reel markers',
          ],
          [
            'Longest scroll',
            mins(longest.span) +
              ' starting ' +
              longest.start.d +
              ' ' +
              longest.start.time,
          ],
          [
            'Estimated video time',
            Math.floor(wt / 3600) +
              ' hr ' +
              Math.floor((wt % 3600) / 60) +
              ' min · ' +
              mins(wt / days(w)) +
              ' per day',
          ],
          ...wm.map(([d, n]) => [
            month(d),
            n +
              ' video views · ' +
              (reelMonth.get(d) || '—') +
              ' confirmed Reels',
          ]),
        ]
      : [],
    Sources: [
      [
        'Reader',
        'Afterglow 3.0 · ' +
          (preview ? 'Synthetic demo' : stats.files + ' files read'),
      ],
      [
        'Exclusions',
        stats.skip +
          ' skipped JSON · ' +
          stats.media +
          ' skipped media · ' +
          stats.bad +
          ' unreadable files or records',
      ],
      [
        'Duplicates',
        stats.dup +
          ' files · ' +
          duplicates.reduce((a, b) => a + b, 0) +
          ' repeated records',
      ],
      [
        'Time',
        'Sessions grouped by local start month. Durations are estimates. Monthly totals may differ due to rounding.',
      ],
      ...sourceLabels
        .slice(0, 200)
        .map(([title, desc], i) => ['File ' + (i + 1) + ' · ' + title, desc]),
      [
        'Limits',
        '96 MB per JSON · 450 MB total expanded selected data · 800,000 rows · 32 MB directory · 180,000 ZIP entries. Use smaller exports on phones.',
      ],
    ],
  }
  if (ch.length)
    panels['Private chats'] = [
      [
        'Device only',
        N(ch.length) +
          ' messages · ' +
          threads.size +
          ' one-to-one threads · top 100 shown. Excluded from all exports.',
      ],
      ...priv,
    ]
  updateBulk()
  if (replay) play(0)
}
$('mask').onchange = () => {
  if (
    !$('mask').checked &&
    !confirm(
      'Reveal public usernames in the viewer? Downloads will still start masked.',
    )
  )
    $('mask').checked = true
  build(false)
}
$('reduce').onchange = () => ($('still').checked = $('reduce').checked)
function detail(section) {
  if (!Object.keys(panels).length) return
  if (!$('viewer').hidden) {
    paused = true
    schedule()
  }
  if (
    section === 'Private chats' &&
    !confirm('Reveal private conversation counts on this screen?')
  )
    return
  if (!Object.hasOwn(panels, section))
    section = !$('viewer').hidden && index === 3 ? 'Creators' : 'Overview'
  $('tabs').replaceChildren()
  for (let name of Object.keys(panels)) {
    let b = document.createElement('button')
    b.textContent = name
    b.setAttribute('aria-pressed', name === section)
    b.onclick = () => detail(name)
    $('tabs').append(b)
  }
  $('insights').replaceChildren()
  let rows = panels[section]
  if (['Months', 'Hours', 'Watch history'].includes(section) && rows.length) {
    const pick = document.createElement('select'),
      out = document.createElement('p')
    pick.setAttribute('aria-label', 'Inspect ' + section)
    rows.forEach(([name], i) => pick.add(new Option(name, String(i))))
    const graphic = document.createElement('div')
    graphic.className = 'interactive'
    const values = rows.map(
      ([, v, count]) =>
        count ?? (parseFloat(String(v).replaceAll(',', '')) || 0),
    )
    const scale = Math.max(...values, 1)
    if (section === 'Hours' || section === 'Months') {
      rows.forEach(([name, v], i) => {
        const button = document.createElement('button')
        button.textContent = name
        button.setAttribute('aria-label', name + ' · ' + v)
        button.style.setProperty('--amount', (100 * values[i]) / scale + '%')
        button.onclick = () => {
          pick.value = String(i)
          pick.onchange()
        }
        graphic.append(button)
      })
    }
    pick.onchange = () => {
      out.textContent = rows[+pick.value].slice(0, 2).join(' · ')
      Array.from(graphic.children).forEach((b, i) =>
        b.setAttribute('aria-pressed', i === +pick.value),
      )
    }
    pick.onchange()
    $('insights').append(pick, out, graphic)
  }
  if (!rows.length)
    $('insights').textContent = 'No supported records for this period.'
  for (let [name, value] of rows) {
    let d = document.createElement('div'),
      h = document.createElement('b'),
      v = document.createElement('span')
    d.className = 'line'
    h.textContent = name
    v.textContent = value
    d.append(h, v)
    $('insights').append(d)
  }
  if (!$('explore').open) $('explore').showModal()
  $('explore').scrollTop = 0
  $('tabs').querySelector('[aria-pressed=true]').focus()
}
$('done').onclick = () => $('explore').close()
$('explore').onclose = () => {
  if (!$('insights')) return
  $('insights').replaceChildren()
  $('tabs').replaceChildren()
}
function updateBulk() {
  let n = include.filter(Boolean).length
  $('bulk').disabled = !n
  $('bulk').textContent = 'Review ' + n + ' images · ZIP'
}
