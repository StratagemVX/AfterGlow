const motion = matchMedia('(prefers-reduced-motion: reduce)')
let returnTo,
  frame = 0,
  elapsed = 0,
  lastTick = null,
  holding = false,
  gesture = null
const duration = 8500
function play(i) {
  returnTo = document.activeElement
  $('pack').inert = document.querySelector('header').inert = true
  $('viewer').hidden = false
  document.body.style.overflow = 'hidden'
  $('about').inert = true
  paused = $('still').checked || $('reduce').checked
  show(i)
  $('pauseBtn').focus()
}
function show(i) {
  if (!cards || $('viewer').hidden) return
  index = i
  screenNode.removeAttribute('aria-label')
  elapsed = 0
  lastTick = null
  document.querySelector('[data-action="move(-1)"]').disabled = i === 0
  $('pos').textContent = i + 1 + ' / 12'
  $('bar').replaceChildren(
    ...titles.map((name, j) => {
      const b = document.createElement('i')
      b.style.setProperty('--fill', j < i ? 1 : 0)
      return b
    }),
  )
  paintStory()
  schedule()
}
function paintStory() {
  const progress =
    $('reduce').checked || motion.matches || $('still').checked
      ? 1
      : Math.min(1, elapsed / 900)
  draw($('screenCard'), index, 1 - (1 - progress) ** 3)
}
function schedule() {
  cancelAnimationFrame(frame)
  lastTick = null
  $('pauseBtn').textContent = paused ? 'Play' : 'Pause'
  if (
    paused ||
    holding ||
    document.hidden ||
    $('viewer').hidden ||
    $('shield').open ||
    $('review').open ||
    $('explore').open
  )
    return
  function advance(t) {
    const prev = elapsed
    if (lastTick !== null) elapsed += Math.max(0, t - lastTick)
    lastTick = t
    if (elapsed >= duration) return move(1)
    if (prev < 900 && !$('reduce').checked && !motion.matches) paintStory()
    $('bar').children[index]?.style.setProperty('--fill', elapsed / duration)
    frame = requestAnimationFrame(advance)
  }
  frame = requestAnimationFrame(advance)
}
function toggle() {
  paused = !paused
  schedule()
}
function move(n) {
  if (index + n >= 12) closeStory()
  else show(Math.max(0, index + n))
}
function closeStory() {
  cancelAnimationFrame(frame)
  holding = false
  gesture = null
  $('pack').inert = document.querySelector('header').inert = false
  $('screenCard').removeAttribute('aria-label')
  $('viewer').hidden = true
  document.body.style.overflow = ''
  $('about').inert = false
  $('screenCard').width = 1080
  if (returnTo?.offsetWidth) returnTo.focus()
  else if (!$('pack').hidden) $('pack').querySelector('button')?.focus()
  returnTo = null
}
document.onkeydown = (e) => {
  if ($('viewer').hidden || document.querySelector('dialog[open]')) return
  if (e.key === 'Escape') closeStory()
  if (e.key === 'ArrowLeft') move(-1)
  if (e.key === 'ArrowRight') move(1)
  if (
    e.key === ' ' &&
    (!e.target.matches('button') || e.target === $('pauseBtn'))
  ) {
    e.preventDefault()
    toggle()
  }
  if (e.key === 'Tab') {
    const nodes = [...$('viewer').querySelectorAll('button:enabled')]
    if (e.shiftKey && document.activeElement === nodes[0]) {
      e.preventDefault()
      nodes.at(-1).focus()
    } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
      e.preventDefault()
      nodes[0].focus()
    }
  }
}
const screenNode = $('screenCard')
screenNode.onpointerdown = (e) => {
  if (!e.isPrimary) return
  gesture = { t: performance.now(), x: e.clientX, y: e.clientY }
  holding = true
  schedule()
}
screenNode.onpointermove = (e) => {
  if (!gesture || !e.isPrimary) return
  const dx = Math.abs(e.clientX - gesture.x)
  if (dx > 12 && dx > Math.abs(e.clientY - gesture.y))
    screenNode.setPointerCapture(e.pointerId)
}
screenNode.onpointerup = (e) => {
  if (!gesture || !e.isPrimary) return
  const { x, y, t } = gesture
  holding = false
  gesture = null
  const dx = e.clientX - x,
    dy = e.clientY - y
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1)
  else if (performance.now() - t < 350 && Math.abs(dy) < 14)
    move(x < innerWidth / 2 ? -1 : 1)
  else schedule()
}
function cancelHold() {
  if (holding) {
    holding = false
    gesture = null
    schedule()
  }
}
screenNode.onpointercancel = screenNode.onlostpointercapture = cancelHold
screenNode.onpointerleave = (e) => {
  if (!screenNode.hasPointerCapture(e.pointerId)) cancelHold()
}
motion.addEventListener('change', () => {
  if (motion.matches) {
    $('reduce').checked = $('still').checked = true
    if (!$('viewer').hidden) {
      paused = true
      paintStory()
      schedule()
    }
  }
})
let idleTimer,
  expires = 0
function renew() {
  if (expires && Date.now() >= expires) {
    wipe()
    return
  }
  clearTimeout(idleTimer)
  expires =
    $('expire').checked && (events?.length || working) ? Date.now() + 300000 : 0
  if (expires) idleTimer = setTimeout(wipe, 300000)
}
for (const type of ['keydown', 'pointerdown', 'change'])
  document.addEventListener(type, renew, true)
function hideNow() {
  if (!events?.length && !working) return
  if ($('explore').open) $('explore').close()
  discardOutput()
  if (!$('viewer').hidden) {
    paused = true
    cancelHold()
    schedule()
  }
  if (!$('shield').open) $('shield').showModal()
}
$('resume').onclick = () => {
  if (expires && Date.now() >= expires) wipe()
  else $('shield').close()
}
$('shield').oncancel = (e) => e.preventDefault()
document.onvisibilitychange = () => {
  if (document.hidden) hideNow()
  else if (expires && Date.now() >= expires) wipe()
}
window.addEventListener('pagehide', wipe)
window.addEventListener('pageshow', (e) => {
  if (e.persisted) wipe()
  if (!events?.length) {
    $('chats').checked = false
    $('mask').checked = true
    $('pick').value = ''
    $('me').value = ''
  }
})
