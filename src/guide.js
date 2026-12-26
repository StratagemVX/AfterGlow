'use strict'
const $ = (id) => document.getElementById(id),
  N = (x) => x.toLocaleString('en-US'),
  pad = (x) => String(x).padStart(2, '0'),
  hour = (x) => (x % 12 || 12) + (x < 12 ? ' AM' : ' PM'),
  seq = (n) => Array.from({ length: n }, (_, i) => i)
const titles = [
  'Cover',
  'The big number',
  'Year in activity',
  'Inner circle',
  'Saved-content era',
  'Your personality',
  'Peak hour',
  'The Reels report',
  'Scrolling sessions',
  'Time on Instagram',
  'Digital memories',
  'Summary',
]
$('chapters').innerHTML = titles.map((x) => '<li>' + x + '</li>').join('')
let sample = 0,
  dragStart
function rotateDeck(delta) {
  sample = (sample + delta + 3) % 3
  document.querySelectorAll('.sample').forEach((card, i) => {
    card.classList.toggle('left', i === (sample + 2) % 3)
    card.classList.toggle('right', i === (sample + 1) % 3)
    card.setAttribute('aria-hidden', i !== sample)
  })
  $('count').textContent = 'Sample ' + pad(sample + 1) + ' / 03'
}
rotateDeck(0)
$('next').onclick = () => rotateDeck(1)
$('prev').onclick = () => rotateDeck(-1)
$('deck').onpointerdown = (e) => {
  if (e.isPrimary) dragStart = e.clientX
}
$('deck').onpointermove = (e) => {
  if (!e.isPrimary || dragStart == null || motion.matches) return
  let dx = e.clientX - dragStart
  if (Math.abs(dx) > 10) $('deck').setPointerCapture(e.pointerId)
  $('deck').style.transform =
    'perspective(850px) rotateY(' + Math.max(-22, Math.min(dx / 4, 22)) + 'deg)'
}
$('deck').onpointercancel = () => {
  dragStart = null
  $('deck').style.transform = ''
}
$('deck').onpointerup = (e) => {
  if (dragStart != null && Math.abs(dragStart - e.clientX) > 35)
    rotateDeck(Math.sign(dragStart - e.clientX))
  $('deck').onpointercancel()
}
let step = -1
let deviceChoice = 0
function stepTo(i) {
  step = i
  $('walk').hidden = i < 0
  if (i >= 0) {
    let pages = [
      [
        ['Profile  ☰', 'Profile  ☰', 'More → Settings'][deviceChoice],
        deviceChoice === 0 ? 'Accounts Center' : 'Accounts Center',
        'Saved',
        'Activity',
      ],
      [
        'Accounts Center',
        'Your information and permissions',
        'Personal details',
        'Password and security',
      ],
      [
        'Export your information',
        'Create export',
        'Choose Instagram profile',
        'Export to device',
      ],
      [
        'Confirm export',
        'Date range → All time',
        'All available information',
        'Media quality',
      ],
      ['Confirm export', 'Format → JSON', 'Low media quality', 'Start export'],
      [
        'Available downloads',
        'Download ZIP',
        ['Files → Downloads', 'Save to Files', 'Downloads folder'][
          deviceChoice
        ],
      ],
    ]
    $('illustration').innerHTML = pages[i]
      .map((x, n) =>
        n === 0
          ? '<h3>' + x + '</h3>'
          : n === 1
            ? '<b>' + x + '</b>'
            : '<span>' + x + '</span>',
      )
      .join('')
  }
  Array.from($('steps').children).forEach((e, n) => {
    e.hidden = i !== -1 && n !== i
    e.classList.toggle('current', n === i)
  })
  $('steps').style.counterReset = 'num ' + Math.max(i, 0)
  $('backStep').disabled = i <= 0
  $('nextStep').textContent =
    i === -1
      ? 'Walk through steps'
      : i === 5
        ? 'Finish'
        : 'Next · ' + (i + 1) + ' / 6'
}
$('nextStep').onclick = () => stepTo(step === 5 ? -1 : step + 1)
$('allSteps').onclick = () => stepTo(-1)
$('backStep').onclick = () => stepTo(step - 1)
function guide(i) {
  deviceChoice = i
  $('devices').innerHTML = ['Android', 'iPhone', 'Web']
    .map(
      (x, j) =>
        '<button aria-pressed="' +
        (j === i) +
        '" data-action="guide(' +
        j +
        ')">' +
        x +
        '</button>',
    )
    .join('')
  $('steps').innerHTML = [
    [
      'Instagram → Profile → ☰ → <b>Accounts Center</b>',
      'Instagram → Profile → ☰ → <b>Accounts Center</b>',
      'Instagram.com → More → Settings → <b>Accounts Center</b>',
    ][i],
    'Your information and permissions → <b>Export your information</b>',
    'Create export → Instagram profile → <b>Export to device</b>',
    'All available information → date range → <b>All time</b>',
    'Format → <b>JSON</b> → Low media quality → Start export',
    'Available downloads → Download → ' +
      ['Files / Downloads', 'Save to Files', 'Downloads folder'][i],
  ]
    .map((x) => '<div>' + x + '</div>')
    .join('')
  stepTo(-1)
}
guide(
  /iPhone|iPad/.test(navigator.userAgent)
    ? 1
    : /Android/.test(navigator.userAgent)
      ? 0
      : 2,
)
const tomorrow = new Date()
tomorrow.setDate(tomorrow.getDate() + 1)
const stamp = (d) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
  start = stamp(tomorrow),
  end = stamp(new Date(+tomorrow + 900000))

function download(blob, name) {
  let a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  objectURLs.add(a.href)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => release(a.href), 5000)
}
function remind() {
  download(
    new Blob(
      [
        [
          'BEGIN:VCALENDAR',
          'VERSION:2.0',
          'PRODID:-//Afterglow//EN',
          'BEGIN:VEVENT',
          'UID:' + start + '@afterglow',
          'DTSTAMP:' + stamp(new Date()),
          'DTSTART:' + start,
          'DTEND:' + end,
          'SUMMARY:Download Instagram export',
          'BEGIN:VALARM',
          'TRIGGER:-PT5M',
          'ACTION:DISPLAY',
          'DESCRIPTION:Check export',
          'END:VALARM',
          'END:VEVENT',
          'END:VCALENDAR',
          '',
        ].join('\r\n'),
      ],
      { type: 'text/calendar' },
    ),
    'Reminder.ics',
  )
}

$('travel').onclick = () => {
  $('diagnostics').open = true
  $('diagnostics').scrollIntoView()
}
