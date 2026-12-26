let generation = 0,
  disposeCheck = () => {}
function statusLabel(label, ok = false) {
  $('status').textContent = label
  $('status').classList.toggle('ready', ok)
}
async function verifyOffline() {
  disposeCheck()
  const ticket = ++generation
  statusLabel('Checking offline files…')
  const sw = navigator.serviceWorker
  if (!sw) return statusLabel('Save the local HTML for offline use')
  const fail = () => {
    if (ticket === generation) {
      disposeCheck()
      statusLabel('Offline files unverified · Keep this tab open')
    }
  }
  const timer = setTimeout(fail, 5000)
  let port
  disposeCheck = () => {
    clearTimeout(timer)
    port?.close()
  }
  try {
    const reg = await sw.register('./sw.js', { updateViaCache: 'none' })
    if (ticket !== generation) return
    const controller = sw.controller
    if (
      !controller ||
      controller.scriptURL !== new URL('./sw.js', location.href).href ||
      reg.scope !== new URL('./', location.href).href
    )
      return fail()
    const ch = new MessageChannel()
    port = ch.port1
    port.onmessage = ({ data }) => {
      if (ticket !== generation) return
      if (
        controller !== sw.controller ||
        data?.version !== 'BUILD_ID' ||
        data.scope !== reg.scope ||
        !data.complete
      )
        return fail()
      disposeCheck()
      statusLabel('Offline files verified', true)
    }
    controller.postMessage('check-offline', [ch.port2])
  } catch {
    fail()
  }
}
navigator.serviceWorker?.addEventListener('controllerchange', verifyOffline)
$('retry').onclick = verifyOffline
verifyOffline()
if (location.hash === '#export' || location.pathname.endsWith('/export'))
  requestAnimationFrame(openGuide)
