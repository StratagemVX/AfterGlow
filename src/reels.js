function summarize(views, partial, verified = false) {
  const confirmed = views.filter((v) => v.r).length,
    other = views.filter((v) => v.other).length
  const unknown = views.length - confirmed - other
  const value = confirmed || (!unknown && !partial && verified ? 0 : null)
  const label = value === null ? 'Unknown' : N(value)
  const note =
    value === null
      ? 'No confirmed count available'
      : value === 0
        ? 'No Reel views recorded in this period'
        : partial || unknown
          ? 'Confirmed views only · Total unknown'
          : 'Recorded views in this export'
  return Object.freeze({
    value,
    other,
    unknown,
    label,
    note,
    combined: views.length,
  })
}
function summary(views) {
  return summarize(views, stats.bad || stats.ambiguous)
}
function watchText(w) {
  const v = summary(w)
  return (
    (preview ? '<small>Demo · Sample data</small>' : '') +
    '<h2>Total Reels Watched</h2><strong aria-hidden="true">' +
    v.label +
    '</strong><span class=sr role=status>' +
    v.label +
    ' · ' +
    v.note +
    '</span><b>' +
    v.note +
    '</b><div>' +
    N(v.combined) +
    ' video views · ' +
    N(v.other) +
    ' other · ' +
    N(v.unknown) +
    ' unclassified</div><div>' +
    span(w) +
    '</div>'
  )
}
function countAt(total, t) {
  return t >= 1200
    ? total
    : Math.min(
        total,
        Math.floor(total * (1 - (1 - Math.max(0, t) / 1200) ** 3)),
      )
}
let counterFrame = 0,
  lastCounter = ''
function showCount() {
  const w = selected.filter((e) => e.k === 8)
  const v = summary(w),
    key = [
      $('period').value,
      $('zone').value,
      $('since').value,
      $('until').value,
    ].join('/')
  if (key === lastCounter) return
  lastCounter = key
  cancelAnimationFrame(counterFrame)
  $('result').innerHTML = watchText(w)
  const node = $('result').querySelector('strong')
  const range = document.createElement('small')
  range.textContent =
    $('period').value === 'Custom'
      ? $('since').value + ' – ' + $('until').value
      : $('period').value
  $('result').append(range)
  if (v.unknown || stats.bad || stats.ambiguous) {
    const info = document.createElement('div')
    info.textContent = [
      v.unknown ? 'Some video types could not be identified.' : '',
      stats.bad ? 'Some records were skipped.' : '',
      stats.ambiguous ? 'Overlapping records may hide rewatches.' : '',
    ].join(' ')
    $('result').append(info)
  }
  if (!v.value || $('still').checked || motion.matches) return
  node.style.minWidth = v.label.length + 'ch'
  let elapsed = 0,
    prev
  function tick(now) {
    if (!node.isConnected) return
    if ($('still').checked || motion.matches) {
      node.textContent = v.label
      return
    }
    if (!document.hidden && !$('shield').open && prev != null)
      elapsed += Math.min(100, now - prev)
    prev = now
    node.textContent = N(countAt(v.value, elapsed))
    if (elapsed < 1200) counterFrame = requestAnimationFrame(tick)
  }
  tick(performance.now())
}
