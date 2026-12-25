$('pick').onchange = (e) => importFiles([...e.target.files])
document.ondragover = (e) => {
  e.preventDefault()
  $('drop').classList.add('over')
}
document.ondragleave = () => $('drop').classList.remove('over')
document.ondrop = (e) => {
  e.preventDefault()
  $('drop').classList.remove('over')
  if (!$('home').hidden) importFiles([...e.dataTransfer.files])
}
function demo() {
  if (working) return
  reset()
  preview = true
  chatIssue = false
  allow = false
  let seed = 71,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    creators = [
      'mira.jpg',
      'daily_dosa',
      'tinyplanet',
      'studio.nova',
      'softfocus',
      'wildtracks',
      'coffeelab',
      'orbit',
      'filmclub',
    ]
  ;[3100, 285, 411, 632, 95, 302, 416, 82, 3180, 890, 31, 15, 149, 0].forEach(
    (n, k) => {
      if (n) found.add(k)
      for (let i = 0; i < n; i++) {
        let watch = k === 8 || k === 9,
          day = watch
            ? 283 + Math.floor(i / 60)
            : Math.floor(rand() * 700) - 365
        let t = Date.UTC(
          2026,
          0,
          1 + day,
          watch
            ? 8 + Math.floor((i % 60) / 15) * 4
            : Math.floor(rand() * 15) + 3,
          watch ? 0 : Math.floor(rand() * 60),
          watch ? (i % 15) * 24 : 0,
        )
        let creator = creators[Math.floor(rand() ** 2 * 9)]
        events.push({
          k,
          t,
          a: creator,
          r: k === 8 && i < 2841,
          ...(k === 13
            ? { pair: ['Me', creator], sender: rand() > 0.5 ? 'Me' : creator }
            : {}),
        })
      }
    },
  )
  finish()
}
function page(x) {
  for (let el of document.querySelectorAll('main')) el.hidden = el.id !== x
  $('actions').innerHTML =
    '<button data-action="hide()">Hide</button> <button data-action="wipe()">Delete my data</button>'
  scrollTo(0, 0)
}
$('privacyOpen').onclick = () => $('privacyCenter').showModal()
$('privacyClose').onclick = () => $('privacyCenter').close()
function wipe() {
  stopRead?.()
  working = false
  clearTimeout(idleTimer)
  expires = 0
  chatIssue = false
  cancelAnimationFrame(counterFrame)
  lastCounter = ''
  maskedCards = null
  discardOutput()
  $('shield').close()
  $('result').replaceChildren()
  $('cancel').hidden = true
  $('chats').disabled = false
  $('dmHelp').textContent = ''
  $('tabs').replaceChildren()
  $('checkDevice').disabled = false
  session++
  returnTo = null
  reset()
  allow = false
  privateView = false
  periodLabel = ''
  include = []
  $('period').replaceChildren()
  $('expire').checked = false
  $('zone').selectedIndex = 0
  $('gap').value = 5
  $('night').value = 0
  $('dawn').value = 5
  $('reduce').checked = motion.matches
  $('still').checked = motion.matches
  $('forget').hidden = true
  $('identity').hidden = true
  $('dates').hidden = true
  $('gallery')
    .querySelectorAll('canvas')
    .forEach((c) => (c.width = 1))
  $('since').value = $('until').value = ''
  $('dm').checked = false
  $('notice').textContent = 'Session cleared.'
  $('home').hidden = false
  $('pack').hidden = $('setup').hidden = true
  $('actions').innerHTML =
    '<button data-action="openGuide()">Export guide</button>'
  signatures?.clear()
  seen?.clear()
  sourceLabels = []
  $('mask').checked = true
  closeStory()
  $('explore').close()
  $('sender').replaceChildren()
  $('insights').replaceChildren()
  panels = []
  chatNames?.clear()
  events = selected = cards = null
  $('pick').value = ''
  $('me').value = ''
  $('chats').checked = false
  for (let id of ['gallery', 'audit', 'methods', 'headline', 'ready'])
    $(id).replaceChildren()
  scrollTo(0, 0)
  $('privacyOpen').focus({ preventScroll: true })
}
const options = (a) => a.map((x) => '<option>' + x + '</option>').join('')
$('zone').innerHTML = options([
  ...new Set([
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    'UTC',
    ...(Intl.supportedValuesOf?.('timeZone') || []),
  ]),
])
for (let id of ['night', 'dawn'])
  $(id).innerHTML = seq(24)
    .map((i) => '<option value=' + i + '>' + hour(i) + '</option>')
    .join('')
$('dawn').value = 5
$('reduce').checked = matchMedia('(prefers-reduced-motion: reduce)').matches
$('forget').onclick = () => {
  chatIssue = false
  events = events.filter((e) => e.k !== 13)
  selected = null
  chatNames.clear()
  $('sender').replaceChildren()
  $('chats').checked = false
  allow = false
  found.delete(13)
  duplicates[13] = 0
  sourceLabels = sourceLabels.filter((x) => x[0] !== names[13])
  stats.files = sourceLabels.length
  if (!events.length) return wipe()
  let previousPeriod = $('period').value,
    oldStart = $('since').value,
    oldEnd = $('until').value
  finish()
  if ([...$('period').options].some((o) => o.value === previousPeriod)) {
    $('period').value = previousPeriod
    $('since').value = oldStart
    $('until').value = oldEnd
    filter()
  }
}
function finish() {
  renew()
  $('forget').hidden = !found.has(13)

  $('sender').replaceChildren(new Option('Choose your name', ''))
  for (let x of chatNames) $('sender').add(new Option(x, x))

  $('still').checked = $('reduce').checked
  $('mask').checked = true
  events.sort((a, b) => a.t - b.t)
  $('dm').checked = false
  $('dm').disabled = !found.has(13)
  $('dmHelp').textContent = chatIssue
    ? 'Some private files were unreadable. Public counts are unchanged.'
    : found.has(13)
      ? 'Private details are visible only in Explore. They never appear in images.'
      : 'No chats counted. To opt in, start over and enable chats before import.'
  localize()
  configure()
}
const span = (a) => (a.length ? a[0].d + ' → ' + a.at(-1).d : 'Unavailable'),
  dayNum = (d) => Date.parse(d) / 86400000,
  days = (a) => (a.length ? dayNum(a.at(-1).d) - dayNum(a[0].d) + 1 : 0)
function localize() {
  let fmt = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
    timeZone: $('zone').value,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  let minute = -1,
    parts,
    day,
    time
  for (let e of events) {
    let m = Math.floor(e.t / 60000)
    if (m !== minute) {
      minute = m
      parts = Object.fromEntries(
        fmt.formatToParts(e.t).map((x) => [x.type, x.value]),
      )
      day = parts.year + '-' + parts.month + '-' + parts.day
      time = parts.hour + ':' + parts.minute
    }
    e.d = day
    e.h = +parts.hour
    e.time = time
  }
  $('period').innerHTML = options(
    [...new Set(events.filter((e) => e.k !== 13).map((e) => e.d.slice(0, 4)))]
      .reverse()
      .concat('All time', 'Custom'),
  )
  const pub = events.filter((e) => e.k !== 13)
  $('since').value = pub[0].d
  $('until').value = pub.at(-1).d
}
