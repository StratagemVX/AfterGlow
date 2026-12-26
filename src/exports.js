let outputJob = 0,
  prepared = null,
  objectURLs = new Set()
function release(url) {
  URL.revokeObjectURL(url)
  objectURLs.delete(url)
}
function discardOutput() {
  outputJob++
  prepared = null
  for (const url of objectURLs) release(url)
  $('proofs').replaceChildren()
  $('review').close()
  $('reveal').checked = false
  $('sharing').disabled = false
  $('sharing').hidden = true
  $('saveFile').disabled = true
  $('outputStatus').textContent = ''
}
function saveOne(i) {
  prepare([i], false)
}

function bundle() {
  prepare(
    seq(12).filter((i) => include[i]),
    true,
  )
}
async function prepare(items, many) {
  if (!items.length || !cards) return
  if (!$('viewer').hidden) {
    paused = true
    schedule()
  }
  discardOutput()
  $('review').showModal()
  $('disclose').hidden = $('mask').checked
  $('reveal').onchange = () => renderBatch(items, many)
  await renderBatch(items, many)
}
async function renderBatch(items, many) {
  const id = ++outputJob
  prepared = null
  for (const url of objectURLs) release(url)
  $('proofs').replaceChildren()
  $('saveFile').disabled = true
  $('sharing').disabled = false
  $('sharing').hidden = true
  const real = $('reveal').checked && !$('mask').checked
  const model = real ? cards : maskedCards
  try {
    const parts = []
    let bytes = 0
    for (const i of items) {
      $('outputStatus').textContent =
        'Preparing ' + (parts.length + 1) + ' of ' + items.length + '…'
      const blob = await png(i, model)
      if (id !== outputJob) return
      if ((bytes += blob.size) > 64e6) throw Error()
      const img = new Image()
      img.src = URL.createObjectURL(blob)
      objectURLs.add(img.src)
      img.alt = [
        titles[i],
        model[i].big,
        model[i].sub,
        ...model[i].lines,
        model[i].note,
      ].join('. ')
      $('proofs').append(img)
      parts.push({ i, blob })
    }
    const file = many
      ? await createZip(parts, id)
      : new File([parts[0].blob], filename(items[0]), { type: 'image/png' })
    if (id !== outputJob) return
    prepared = file
    $('saveFile').disabled = false
    $('outputStatus').textContent =
      (real ? 'Real usernames visible. ' : 'Aliases enabled. ') +
      'Dates and counts can identify you. Check every image before saving.'
    $('sharing').hidden = !navigator.canShare?.({ files: [file] })
  } catch {
    if (id === outputJob)
      $('outputStatus').textContent =
        'Unable to prepare this output. Try fewer cards.'
  }
}
$('saveFile').onclick = () => {
  if (!prepared) return
  download(prepared, prepared.name)
  $('outputStatus').textContent = 'Download requested. Check your downloads.'
}
$('sharing').onclick = async () => {
  if (!prepared) return
  const id = outputJob
  $('sharing').disabled = true
  try {
    await navigator.share({ files: [prepared] })
    if (id === outputJob)
      $('outputStatus').textContent = 'Share request handed to the device.'
  } catch (e) {
    if (id === outputJob)
      $('outputStatus').textContent =
        e.name === 'AbortError'
          ? 'Sharing cancelled.'
          : 'Sharing unavailable. Save a local copy if you choose.'
  } finally {
    if (id === outputJob) $('sharing').disabled = false
  }
}
$('review').oncancel = (e) => {
  e.preventDefault()
  discardOutput()
}
$('stopOutput').onclick = discardOutput
$('allCards').onclick = () => selectCards(true)
$('noCards').onclick = () => selectCards(false)
function selectCards(on) {
  include.fill(on)
  for (const el of $('gallery').querySelectorAll('[data-include]'))
    el.checked = on
  updateBulk()
}
function png(i, model = cards) {
  let c = document.createElement('canvas')
  c.width = 1080
  c.height = 1920
  draw(c, i, 1, model)
  return new Promise((resolve, reject) =>
    c.toBlob((blob) => {
      c.width = c.height = 1
      blob ? resolve(blob) : reject(Error('PNG unavailable'))
    }),
  )
}
const filename = (i) => 'Afterglow-' + pad(i + 1) + '.png'
function fields(...v) {
  let a = []
  for (let x of v)
    if (typeof x === 'number') a.push(x & 255, (x >>> 8) & 255)
    else if (Array.isArray(x))
      a.push(
        x[0] & 255,
        (x[0] >>> 8) & 255,
        (x[0] >>> 16) & 255,
        (x[0] >>> 24) & 255,
      )
    else a.push(...new TextEncoder().encode(x))
  return new Uint8Array(a)
}
async function createZip(parts, id) {
  let data = [],
    directory = [],
    offset = 0
  for (const { i, blob } of parts) {
    let b = new Uint8Array(await blob.arrayBuffer()),
      name = filename(i),
      common = [
        20,
        0,
        0,
        0,
        33,
        [crc(b)],
        [b.length],
        [b.length],
        name.length,
        0,
      ],
      head = fields([0x04034b50], ...common, name)
    if (id !== outputJob) return
    data.push(head, b)
    directory.push(
      fields([0x02014b50], 20, ...common, 0, 0, 0, [0], [offset], name),
    )
    offset += head.length + b.length
  }
  let n = directory.length
  return new File(
    [
      new Blob(
        [
          ...data,
          ...directory,
          fields(
            [0x06054b50],
            0,
            0,
            n,
            n,
            [directory.reduce((a, b) => a + b.length, 0)],
            [offset],
            0,
          ),
        ],
        { type: 'application/zip' },
      ),
    ],
    'Afterglow.zip',
    { type: 'application/zip' },
  )
}
