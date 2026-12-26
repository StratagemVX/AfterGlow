import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
const read = (name) => readFileSync(name, 'utf8')
const functions = new Function(
  'N',
  read('src/parser.js') +
    '\n' +
    read('src/reels.js') +
    '\nreturn {readParts,summarize,countAt}',
)
const { readParts, summarize, countAt } = functions((x) =>
  x.toLocaleString('en-US'),
)
const json = (name, data) => new File([JSON.stringify(data)], name + '.json')
const watch = (rows) => json('videos_watched', rows)
const timestamp = 1767225600
const item = (i, type) => ({ timestamp: timestamp + i, view_event_id: i, type })
const mixed = Array.from({ length: 100 }, (_, i) =>
  item(i, i < 72 ? 'clips' : i < 80 ? 'feed_video' : 'video'),
)
test('72 reels / 8 known non-reels / 20 unclassified', async () => {
  const r = await readParts([watch(mixed)], false)
  assert.equal(r.stats.bad, 0)
  assert.deepEqual(summarize(r.events, false), {
    label: '72',
    value: 72,
    other: 8,
    unknown: 20,
    combined: 100,
    note: 'Confirmed views only · Total unknown',
  })
})
test('dedicated and generic overlap; rewatch and order', async () => {
  const a = watch([
    { ...item(1, 'video'), media_id: 12 },
    { ...item(2, 'clips'), media_id: 12 },
  ])
  const b = json('reels_watched', [item(1, 'video')])
  for (const parts of [
    [a, b],
    [b, a],
  ]) {
    const r = await readParts(parts, false)
    assert.equal(summarize(r.events, false).value, 2)
    assert.equal(r.duplicates[8], 1)
  }
})
test('no ID, repeated media, ambiguous overlap', async () => {
  const a = watch([
    { timestamp, media_id: 42 },
    { timestamp: timestamp + 5, media_id: 42, type: 'clips' },
  ])
  const b = json('reels_watched', [{ timestamp, media_id: 42 }])
  const r = await readParts([a, b], false)
  assert.equal(r.stats.ambiguous, true)
  assert.equal(summarize(r.events, true).value, 2)
})
test('unclassified watches and saved links never count as Reel views', async () => {
  const r = await readParts(
    [
      watch(mixed.slice(-20)),
      json('saved_posts', [{ timestamp, url: '/reel/saved' }]),
    ],
    false,
  )
  assert.equal(
    summarize(
      r.events.filter((x) => x.k === 8),
      false,
    ).value,
    null,
  )
  assert.equal(summarize([], false).label, 'Unknown')
  assert.equal(summarize([], false, true).value, 0)
  assert.equal(summarize([], true, true).value, null)
})
test('conflicting markers, unrelated links, local URL parsing', async () => {
  const r = await readParts(
    [
      watch([
        { timestamp, url: 'https://example.org/reel/other' },
        {
          timestamp: timestamp + 1,
          url: 'https://www.instagram.com/reel/abc/',
        },
        { timestamp: timestamp + 2, type: 'feed_video', url: '/reel/test' },
      ]),
    ],
    false,
  )
  assert.equal(summarize(r.events, false).value, 1)
})
test('chat text discarded; private processing is separate', async () => {
  const chat = json('messages/inbox/label_987/message_1', {
    participants: [{ name: 'Test A' }, { name: 'Test B' }],
    messages: [
      {
        sender_name: 'Test A',
        timestamp_ms: timestamp * 1000,
        content: 'SYNTHETIC_BODY',
      },
    ],
  })
  const pub = await readParts([watch(mixed), chat], false)
  assert.equal(pub.events.length, 100)
  const priv = await readParts([chat], true)
  assert.equal(priv.events.length, 1)
  assert.equal(priv.events[0].a, 'Chat 1')
  assert.doesNotMatch(JSON.stringify(priv), /SYNTHETIC_BODY|label_987/)
  const malformed = new File(['{invalid'], chat.name)
  assert.equal((await readParts([malformed], false)).stats.bad, 0)
  assert.equal((await readParts([malformed], true)).stats.bad, 1)
})
test('bounded import, conflicting owners, malformed files', async () => {
  const docs = ['A', 'B'].map((account_id) =>
    json('videos_watched', { account_id, rows: [item(1, 'video')] }),
  )
  assert.ok((await readParts(docs, false)).conflict)
  assert.equal(
    (await readParts([watch(mixed)], false, undefined, 10)).stats.bad,
    1,
  )
  assert.equal(
    (await readParts([watch(mixed)], false, undefined, 1e6, 20)).events.length,
    20,
  )
  assert.equal(
    (await readParts([new File(['bad'], 'test.zip')], false)).stats.bad,
    1,
  )
})
test('monotone renderer at both refresh rates', () => {
  for (const n of [0, 1, 999, 1000, 12345678]) {
    for (const fps of [60, 120]) {
      let previous = -1
      for (let t = 0; t < 1200; t += 1000 / fps) {
        const next = countAt(n, t)
        assert.ok(next >= previous && next <= n)
        previous = next
      }
      assert.equal(countAt(n, 1200), n)
    }
  }
})
for (const path of ['', 'iphone/']) {
  test('worker bundle and CSP ' + path, async () => {
    const scope = 'https://example.invalid/' + path,
      handlers = {}
    const self = {
      registration: { scope },
      addEventListener: (type, fn) => (handlers[type] = fn),
    }
    vm.runInNewContext(read('public/' + path + 'sw.js'), {
      self,
      URL,
      Response,
      atob,
    })
    let id
    handlers.message({
      source: { url: scope },
      data: 'check-offline',
      ports: [{ postMessage: (v) => (id = v) }],
    })
    assert.equal(id.complete, true)
    for (const file of [
      'index.html',
      'Afterglow.html',
      'manifest.webmanifest',
      'export',
      'private.zip',
    ]) {
      let response
      handlers.fetch({
        request: { method: 'GET', url: scope + file },
        respondWith: (r) => (response = r),
      })
      if (file === 'private.zip') {
        assert.equal(response, undefined)
        continue
      }
      const data = await response.text()
      assert.equal(
        data,
        read('public/' + path + (file === 'export' ? 'index.html' : file)),
      )
      if (file.includes('html')) {
        const script = data.split('<script>')[1].split('</script>')[0]
        new vm.Script(script)
        const hash = createHash('sha256').update(script).digest('base64')
        assert.ok(
          data.includes(hash) &&
            response.headers.get('Content-Security-Policy').includes(hash),
        )
      }
    }
  })
}
