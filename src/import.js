let stopRead = null,
  chatIssue = false
function parseFiles(files, privateOnly, limit, rows) {
  const id = session
  return new Promise((resolve, reject) => {
    let worker,
      url,
      timeout,
      done = false
    const stop = (value) => {
      if (done) return
      done = true
      clearTimeout(timeout)
      worker?.terminate()
      if (url) URL.revokeObjectURL(url)
      stopRead = null
      if (value) resolve(value)
      else reject(Error('Processing stopped'))
    }
    stopRead = () => stop()
    timeout = setTimeout(stopRead, 120000)
    try {
      const code =
        "'use strict';" +
        readParts.toString() +
        `
      self.onmessage=async({data:d})=>{
        if(d.v!==1||!Number.isSafeInteger(d.id)||!Array.isArray(d.files)||d.files.length>256)return
        const send=(type,value)=>postMessage({v:1,id:d.id,type,value})
        try{send('complete',await readParts(d.files,d.privateOnly,n=>send('progress',n),d.limit,d.rows))}
        catch{send('failed')}
      }`
      url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      worker = new Worker(url)
      worker.onerror = worker.onmessageerror = stopRead
      worker.onmessage = ({ data }) => {
        if (done || id !== session || data?.id !== id || data.v !== 1) return
        if (data.type === 'progress' && Number.isSafeInteger(data.value)) {
          $('notice').textContent = N(data.value) + ' records checked locally'
        } else
          stop(
            data.type === 'complete' && Array.isArray(data.value?.events)
              ? data.value
              : null,
          )
      }
      worker.postMessage({ v: 1, id, files, privateOnly, limit, rows })
    } catch {
      if (files.reduce((n, f) => n + f.size, 0) > 2e6) return stop()
      readParts(
        files,
        privateOnly,
        () => {},
        Math.min(limit, 4e6),
        Math.min(rows, 15000),
      ).then(stop, () => stop())
    }
  })
}
async function importFiles(files) {
  $('pick').value = ''
  if (working || !files.length || $('home').hidden) return
  if (
    files.length > 256 ||
    files.some((f) => !/(\.zip|\.json)$/i.test(f.name))
  ) {
    $('notice').textContent =
      'Choose up to 256 ZIP or JSON files from one export.'
    return
  }
  const hints = files
    .map((f) => handle(f.name.match(/^instagram-(.+?)-\d{4}-/i)?.[1]))
    .filter(Boolean)
  if (new Set(hints).size > 1) {
    $('notice').textContent =
      'These files may belong to different accounts. Select one export.'
    return
  }
  if (
    files.length > 1 &&
    !confirm(
      'Account ownership cannot be verified. Are all parts from the same account and export?',
    )
  )
    return
  const id = ++session
  working = true
  reset()
  renew()
  chatIssue = false
  $('cancel').hidden = false
  $('chats').disabled = true
  $('notice').textContent = 'Checking activity on this device…'
  $('notice').scrollIntoView({ block: 'center' })
  try {
    const result = await parseFiles(files, false, 450e6, 800000)
    if (session !== id) return
    if (result.conflict) {
      $('notice').textContent =
        'Different account identifiers detected. Select one export.'
      return
    }
    if (!result.events.length) {
      $('notice').textContent = result.stats.inflateError
        ? 'Extract this archive locally and choose the JSON files.'
        : 'No supported public activity. Choose a local Instagram JSON export with dated activity.'
      return
    }
    if (allow) {
      $('notice').textContent = 'Counting optional chat metadata…'
      try {
        const chat = await parseFiles(
          files,
          true,
          Math.min(64e6, Math.max(0, 450e6 - result.stats.bytes)),
          Math.min(150000, 800000 - result.events.length),
        )
        if (id !== session) return
        chatIssue = !!chat.stats.bad
        if (chat.events.length) {
          result.events = result.events.concat(chat.events)
          result.found.add(13)
          result.chatNames = chat.chatNames
        }
      } catch {
        if (id !== session) return
        chatIssue = true
      }
    }
    if (id !== session) return
    ;({ events, stats, found, sourceLabels, duplicates, chatNames } = result)
    $('notice').textContent = ''
    finish()
  } catch {
    if (session === id) {
      wipe()
      $('notice').textContent =
        'Could not finish reading. Save the files locally or try a smaller date range.'
    }
  } finally {
    if (session === id) {
      working = false
      $('cancel').hidden = true
      $('chats').disabled = false
    }
  }
}
