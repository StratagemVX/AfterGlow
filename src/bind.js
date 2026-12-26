$('actions').innerHTML =
  '<button data-action="openGuide()">Export guide</button>'
function openGuide() {
  $('guide').open = true
  $('guide').scrollIntoView()
}
document.addEventListener('click', (e) => {
  let action = e.target.closest('[data-action]')?.dataset.action
  if (!action) return
  let commands = {
    'pick.click()': () => $('pick').click(),
    'demo()': demo,
    'build()': () => build(),
    'bundle()': bundle,
    'configure()': configure,
    'remind()': remind,
    'move(-1)': () => move(-1),
    'move(1)': () => move(1),
    'toggle()': toggle,
    'closeStory()': closeStory,
    'saveOne(index)': () => saveOne(index),
    'hide()': hideNow,
    'wipe()': wipe,
    'openGuide()': openGuide,
    'detail()': () => detail(),
  }
  if (Object.hasOwn(commands, action)) return commands[action]()
  let m = action.match(/^(guide|play|saveOne)\((\d{1,2})\)$/)
  if (m && +m[2] < (m[1] === 'guide' ? 3 : 12))
    ({ guide, play, saveOne })[m[1]](+m[2])
})
$('gallery').onchange = (e) => {
  if (e.target.hasAttribute('data-include')) {
    include[+e.target.dataset.include] = e.target.checked
    updateBulk()
  }
}
$('checkDevice').onclick = async () => {
  if (working || !$('setup').hidden || !$('pack').hidden) return
  const checkId = ++session
  working = true
  reset()
  allow = false
  $('checkDevice').disabled = true
  let result = [
    navigator.onLine
      ? 'Browser reports a connection or unknown status.'
      : 'Browser reports offline.',
  ]
  try {
    let f = new Blob([
      Uint8Array.from(
        atob(
          'UEsDBBQAAAAIAO+smF0apxb+NQAAAHMAAAATAAAAdmlkZW9zX3dhdGNoZWQuanNvbouuVirJzE0tLknMLVCyUjA0NzM3MjI1MzDQUVAqqSxIBYopBbm6+gQr1eooUKzW0sCwNhYAUEsDBBQAAAAIAO+smF1Dv6ajBAAAAAIAAAAkAAAAbWVzc2FnZXMvaW5ib3gvdGVzdF8xL21lc3NhZ2VfMS5qc29uq64FAFBLAwQUAAAACADvrJhdAAAAAAIAAAAAAAAADgAAAG1lZGlhL3Rlc3QuanBnAwBQSwECFAMUAAAACADvrJhdGqcW/jUAAABzAAAAEwAAAAAAAAAAAAAAgAEAAAAAdmlkZW9zX3dhdGNoZWQuanNvblBLAQIUAxQAAAAIAO+smF1Dv6ajBAAAAAIAAAAkAAAAAAAAAAAAAACAAWYAAABtZXNzYWdlcy9pbmJveC90ZXN0XzEvbWVzc2FnZV8xLmpzb25QSwECFAMUAAAACADvrJhdAAAAAAIAAAAAAAAADgAAAAAAAAAAAAAAgAGsAAAAbWVkaWEvdGVzdC5qcGdQSwUGAAAAAAMAAwDPAAAA2gAAAAAA',
        ),
        (x) => x.charCodeAt(0),
      ),
    ])
    const resultData = await parseFiles([f], false, 1e6, 20)
    if (checkId !== session) return
    ;({ events, stats, duplicates } = resultData)
    if (stats.inflateError)
      throw Error(
        'Extract compressed ZIPs locally, then select the JSON files.',
      )
    if (
      events.length !== 2 ||
      !events[0].r ||
      duplicates[8] !== 1 ||
      stats.skip !== 1 ||
      stats.media !== 1
    )
      throw Error('ZIP check failed. Try a current full browser.')
    result.push(
      'Passed · Compressed ZIP, Reel marker, duplicates, media and chat exclusions',
    )
    preview = true
    periodLabel = 'Test'
    cards = [
      {
        big: 'Offline',
        sub: 'Device check',
        lines: ['Synthetic sample only'],
        note: 'No personal export used.',
      },
    ]
    let image = await png(0)
    if (image.size < 1000) throw Error('Image check failed.')
    result.push('Passed · 1080 × 1920 PNG generated in memory')
    result.push(
      'Self-test passed. Local checks complete. Use the demo to test saving and sharing.',
    )
  } catch (e) {
    result.push('Incomplete · ' + e.message)
  } finally {
    if (checkId !== session) return
    cards = null
    reset()
    working = false
    $('checkDevice').disabled = false
    $('checks').textContent = result.join('\n')
  }
}
