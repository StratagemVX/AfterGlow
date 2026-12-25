// This entire function also runs in a dedicated local Blob worker.
async function readParts(
  files,
  privateOnly,
  progress = () => {},
  byteLimit = 450e6,
  rowLimit = 800000,
) {
  const seq = (n) => Array.from({ length: n }, (_, i) => i),
    N = String
  const clean = (x) =>
    typeof x === 'string'
      ? x.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 90)
      : ''
  const owners = new Set(),
    threads = new Map(),
    views = new Map()
  let compressed = 0
  function checkShape(raw) {
    let depth = 0,
      quoted = false,
      length = 0
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i]
      if (quoted && c === '\\') {
        i++
        continue
      }
      if (c === '"') {
        quoted = !quoted
        length = 0
      } else if (quoted) {
        if (++length > 1e6) throw Error()
      } else if (c === '{' || c === '[') {
        if (++depth > 64) throw Error()
      } else if (c === '}' || c === ']') depth--
    }
  }
  const names = [
    'Liked posts',
    'Liked comments',
    'Comments',
    'Saved posts',
    'Following',
    'Followers',
    'Story reactions',
    'Searches',
    'Videos & Reels watched',
    'Posts viewed',
    'Your posts',
    'Your Reels',
    'Your stories',
    'Private chats',
  ]
  const patterns = [
    /^liked_posts$/,
    /^liked_comments$/,
    /^(post_comments|reels_comments|reel_comments|comments|post_and_reel_comments)$/,
    /^saved_(posts|collections_posts)$/,
    /^following$/,
    /^followers$/,
    /^(story_likes|likes_on_stories|story_polls|story_questions|story_quizzes|story_sliders|polls|questions|quizzes|emoji_sliders|sliders|story_reactions|story_replies|countdowns|stories_likes|story_interactions)$/,
    /^(recent_searches|.*_searches|search_history|searches)$/,
    /^(videos_watched|video_watch_history|reels_watched|watched_reels|reels_watch_history|watch_history|videos_you.ve_watched|videos_you_watched|videos_and_reels_watched)$/,
    /^(posts_viewed|posts_you.ve_seen|posts_seen)$/,
    /^(posts|your_posts)$/,
    /^(reels|your_reels)$/,
    /^(stories|your_stories)$/,
  ]
  function supportsDeflate() {
    try {
      new DecompressionStream('deflate-raw')
      return true
    } catch {
      return false
    }
  }
  let cancelled = false,
    session = 0
  let processed = 0,
    sourceLabels = [],
    signatures,
    duplicates,
    chatNames,
    panels = [],
    events,
    found,
    stats,
    allow,
    seen,
    selected,
    preview = false,
    working = false
  function reset() {
    processed = 0
    sourceLabels = []
    signatures = new Set()
    duplicates = names.map(() => 0)
    chatNames = new Set()
    events = []
    found = new Set()
    seen = new Set()
    stats = { files: 0, skip: 0, media: 0, bad: 0, dup: 0, bytes: 0 }
    allow = privateOnly
    preview = false
  }
  const crcTable = seq(256).map((x) => {
    for (let i = 0; i < 8; i++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1
    return x
  })
  function crc(data) {
    let x = -1
    for (let b of data) x = crcTable[(x ^ b) & 255] ^ (x >>> 8)
    return ~x >>> 0
  }
  const utf = new TextDecoder('utf-8', { fatal: true }),
    view = async (f, p, n) =>
      new DataView(await f.slice(p, p + n).arrayBuffer()),
    u = (v, p) => v.getUint32(p, true),
    s = (v, p) => v.getUint16(p, true),
    big = (v, p) => Number(v.getBigUint64(p, true))
  async function zip(f) {
    if (f.size < 22) throw Error()
    let off = Math.max(0, f.size - 65557),
      v = await view(f, off, f.size),
      p = v.byteLength - 22
    while (p >= 0 && u(v, p) !== 0x06054b50) p--
    if (
      p < 0 ||
      p + 22 + s(v, p + 20) !== v.byteLength ||
      s(v, p + 4) ||
      s(v, p + 6)
    )
      throw Error()
    let size = u(v, p + 12),
      at = u(v, p + 16)
    if (size === 4294967295 || at === 4294967295 || s(v, p + 10) === 65535) {
      let loc = await view(f, off + p - 20, 20)
      if (u(loc, 0) === 0x07064b50) {
        let z = await view(f, big(loc, 8), 56)
        if (u(z, 0) !== 0x06064b50) throw Error()
        size = big(z, 40)
        at = big(z, 48)
      }
    }
    if (
      !Number.isSafeInteger(size) ||
      !Number.isSafeInteger(at) ||
      size > 32e6 ||
      at + size > f.size
    )
      throw Error()
    v = await view(f, at, size)
    for (p = 0; p < size; ) {
      if (cancelled) throw Error()
      if ((stats.entries = (stats.entries || 0) + 1) > 180000) throw Error()
      if (u(v, p) !== 0x02014b50) throw Error()
      let method = s(v, p + 10),
        check = u(v, p + 16),
        packed = u(v, p + 20),
        len = u(v, p + 24),
        pos = u(v, p + 42),
        a = p + 46,
        b = a + s(v, p + 28),
        e = b + s(v, p + 30),
        name = utf.decode(new Uint8Array(v.buffer, a, b - a)),
        encrypted = s(v, p + 8) & 1
      for (let j = b; j + 4 <= e; j += 4 + s(v, j + 2))
        if (s(v, j) === 1) {
          let k = j + 4
          if (len === 4294967295) {
            len = big(v, k)
            k += 8
          }
          if (packed === 4294967295) {
            packed = big(v, k)
            k += 8
          }
          if (pos === 4294967295) pos = big(v, k)
        }
      p = e + s(v, p + 32)
      if (p > size || b - a > 2048) throw Error()
      await ingest(name, len, async () => {
        if (
          !Number.isSafeInteger(pos) ||
          pos < 0 ||
          !Number.isSafeInteger(len) ||
          !Number.isSafeInteger(packed) ||
          encrypted ||
          ![0, 8].includes(method) ||
          packed > 100e6 ||
          (compressed += packed) > 450e6
        )
          throw Error()
        let h = await view(f, pos, 30),
          q = pos + 30 + s(h, 26) + s(h, 28)
        if (
          u(h, 0) !== 0x04034b50 ||
          s(h, 6) & 1 ||
          s(h, 8) !== method ||
          q + packed > at ||
          s(h, 26) > 2048
        )
          throw Error()
        if (
          utf.decode(
            await f.slice(pos + 30, pos + 30 + s(h, 26)).arrayBuffer(),
          ) !== name
        )
          throw Error()
        if (
          !(s(h, 6) & 8) &&
          (u(h, 14) !== check ||
            ![packed, 4294967295].includes(u(h, 18)) ||
            ![len, 4294967295].includes(u(h, 22)))
        )
          throw Error()
        if (method === 0 && packed !== len) throw Error()
        let stream = f.slice(q, q + packed).stream()
        if (method && !supportsDeflate()) {
          stats.inflateError = true
          throw Error()
        }
        if (method)
          stream = stream.pipeThrough(new DecompressionStream('deflate-raw'))
        let reader = stream.getReader(),
          buf = new Uint8Array(len),
          n = 0
        while (true) {
          let { value, done } = await reader.read()
          if (cancelled) {
            await reader.cancel()
            throw Error()
          }
          if (done) break
          if (n + value.length > len) {
            await reader.cancel()
            throw Error()
          }
          buf.set(value, n)
          n += value.length
        }
        if (n !== len || crc(buf) !== check) throw Error()
        return buf
      })
    }
  }
  function handle(x) {
    return typeof x === 'string' &&
      /^@?[\w.]{1,30}$/.test(x) &&
      !/^@?\d{7,}$/.test(x)
      ? x.replace(/^@/, '').toLowerCase()
      : ''
  }
  // Walk JSON tokens, decoding only structural keys and selected metadata.
  function metadata(raw) {
    let p = 0,
      rows = [],
      pair = []
    const ws = () => {
      while (p < raw.length && /\s/.test(raw[p])) p++
    }
    function take(c) {
      ws()
      if (raw[p++] !== c) throw Error()
    }
    function string(keep) {
      let start = p
      take('"')
      while (p < raw.length) {
        let c = raw[p++]
        if (c === '"')
          return keep && p - start < 512 ? JSON.parse(raw.slice(start, p)) : ''
        if (c === '\\') p++
      }
      throw Error()
    }
    function read(mode, depth = 0) {
      if (depth > 64) throw Error()
      ws()
      if (raw[p] === '"') return string(mode === 'keep')
      if (raw[p] === '{') {
        p++
        ws()
        let tmp = {}
        if (raw[p] !== '}')
          while (true) {
            ws()
            let key = string(mode !== 'skip')
            take(':')
            let child =
              mode === 'root' && ['participants', 'messages'].includes(key)
                ? key
                : (mode === 'participant' && key === 'name') ||
                    (mode === 'message' &&
                      ['sender_name', 'timestamp_ms'].includes(key))
                  ? 'keep'
                  : 'skip'
            let val = read(child, depth + 1)
            if (child === 'keep' && ['string', 'number'].includes(typeof val))
              tmp[key] = val
            ws()
            if (raw[p] !== ',') break
            p++
          }
        take('}')
        if (mode === 'participant') {
          if (!tmp.name) throw Error()
          pair.push(tmp.name)
        }
        if (mode === 'message') {
          if (rows.length >= rowLimit) throw Error()
          rows.push(tmp)
        }
        return
      }
      if (raw[p] === '[') {
        p++
        ws()
        if (raw[p] !== ']')
          while (true) {
            read(
              mode === 'messages'
                ? 'message'
                : mode === 'participants'
                  ? 'participant'
                  : 'skip',
              depth + 1,
            )
            ws()
            if (raw[p] !== ',') break
            p++
          }
        take(']')
        return
      }
      let start = p
      while (p < raw.length && !/[\s,\]}]/.test(raw[p])) p++
      if (start === p || p - start > 50) throw Error()
      if (mode === 'keep') return Number(raw.slice(start, p))
    }
    read('root')
    ws()
    if (p !== raw.length) throw Error()
    return { rows, pair }
  }
  async function ingest(path, len, read) {
    if (
      path.startsWith('/') ||
      path.includes('\\') ||
      path.includes('\0') ||
      path.split('/').includes('..') ||
      path.length > 2048
    ) {
      stats.skip++
      return
    }
    let name = path.toLowerCase().split('/').pop()
    if (!name.endsWith('.json')) {
      if (/\.(jpe?g|png|mp4|webp|mov|aac|m4a)$/.test(name)) stats.media++
      return
    }
    if (
      /(^|[/])(security_and_login_information|personal_information|payment_information|contacts|passwords|login_and_account_creation|device_information)([/]|$)/i.test(
        path,
      )
    ) {
      stats.skip++
      return
    }
    let base = name.replace(/(_\d+)?\.json$/, ''),
      kind = patterns.findIndex((r) => r.test(base))
    if (/(^|\/)messages\//i.test(path) || base === 'message')
      kind =
        allow && /\/inbox\/[^/]+\/message_\d+\.json$/i.test('/' + path)
          ? 13
          : -1
    if (kind >= 0 && (kind === 13) !== privateOnly) return
    if (kind < 0) {
      stats.skip++
      return
    }
    try {
      if (
        !Number.isSafeInteger(len) ||
        len < 0 ||
        len > 96e6 ||
        (stats.bytes += len) > byteLimit ||
        events.length >= rowLimit
      )
        throw Error()
      let data = await read(),
        key =
          kind +
          '_' +
          (kind === 8 &&
          /^(reels_watched|watched_reels|reels_watch_history)$/.test(base)
            ? 'dedicated_'
            : '') +
          (kind === 13 ? path.split('/').at(-2) : '') +
          '_' +
          len +
          '_' +
          (globalThis.crypto?.subtle
            ? new Uint8Array(await crypto.subtle.digest('SHA-256', data)).join(
                '.',
              )
            : crc(data))
      if (cancelled) return
      if (seen.has(key)) {
        stats.dup++
        return
      }
      seen.add(key)
      let raw = new TextDecoder('utf-8', { fatal: true }).decode(data),
        before = events.length
      function add(t, a, r = false, sender = '', pair = null, other = false) {
        if (typeof t !== 'number' && typeof t !== 'string') {
          stats.bad++
          return
        }
        let x = Number(t)
        if (
          !Number.isFinite(x) &&
          typeof t === 'string' &&
          /^\d{4}-\d\d-\d\d/.test(t)
        )
          x = Date.parse(t)
        if (x < 1e11) x *= 1000
        if (!(x >= Date.UTC(2010, 0) && x < Date.UTC(2100, 0))) {
          stats.bad++
          return
        }
        if (events.length >= rowLimit) throw Error()
        let ev = { t: x, k: kind, a, r, other }
        if (pair) Object.assign(ev, { pair, sender })
        events.push(ev)
        return ev
      }
      if (kind === 13) {
        let parsed = metadata(raw)
        if (parsed.pair.length !== 2) {
          stats.skip++
          return
        }
        let folder = path.split('/').at(-2)
        if (!threads.has(folder))
          threads.set(folder, 'Chat ' + (threads.size + 1))
        let thread = threads.get(folder),
          pair = parsed.pair.map(clean)
        pair.forEach((x) => chatNames.add(x))
        for (let m of parsed.rows) {
          if (++processed > 1000000) throw Error()
          let sig = JSON.stringify([13, thread, m.timestamp_ms, m.sender_name])
          if (signatures.has(sig)) {
            duplicates[13]++
            continue
          }
          signatures.add(sig)
          add(m.timestamp_ms, thread, false, clean(m.sender_name), pair)
        }
      } else {
        checkShape(raw)
        let j = JSON.parse(raw)
        if (j && typeof j === 'object' && !Array.isArray(j)) {
          let id = j.account_id ?? j.export_account_id
          if (id != null && /^[a-z0-9._-]{1,80}$/i.test(String(id)))
            owners.add(String(id).toLowerCase())
        }
        let copies = new Map()
        let groups = Array.isArray(j)
          ? [['', j]]
          : Object.entries(j).filter(
              ([key, v]) =>
                Array.isArray(v) &&
                !/messages|participants|attachments/.test(key),
            )
        if (!groups.length) throw Error()
        for (let [group, rows] of groups)
          for (let row of rows) {
            if (++processed % 4096 === 0) {
              progress(processed)
              await new Promise((resolve) => setTimeout(resolve, 0))
            }
            if (cancelled || processed > 1000000) throw Error()
            if (!row || typeof row !== 'object' || Array.isArray(row)) {
              stats.bad++
              continue
            }
            let m = row.string_map_data || {},
              l = row.string_list_data?.[0] || {},
              values = Object.values(m)
            if (values.length > 512) {
              stats.bad++
              continue
            }
            let time =
              m.Time?.timestamp ??
              m['Time Watched']?.timestamp ??
              m['Saved on']?.timestamp ??
              row.timestamp ??
              row.creation_timestamp ??
              row.media?.[0]?.creation_timestamp ??
              l.timestamp ??
              values.find((v) => v?.timestamp)?.timestamp ??
              row.timestamp_ms
            let a =
              [
                m.Author?.value,
                m['Account Name']?.value,
                m['Media Owner']?.value,
                m['Media owner']?.value,
                m['Owner']?.value,
                m.Username?.value,
                row.author,
                row.username,
                kind === 5 ? l.value : null,
                [0, 1, 3, 4, 6, 8].includes(kind) ? row.title : null,
              ]
                .map(handle)
                .find(Boolean) || ''

            if (kind === 8) {
              const types = [
                row.product_type,
                row.media_product_type,
                row.type,
                row.media_type,
                m['Media Type']?.value,
                m['Product Type']?.value,
                m.Type?.value,
                m['Content Type']?.value,
              ]
              const link = [
                row.href,
                row.url,
                l.href,
                ...values.map((x) => x?.href),
              ].find(
                (x) =>
                  typeof x === 'string' &&
                  /^(?:https?:\/\/(?:www\.)?instagram\.com)?\/reels?\/[\w-]+\/?(?:[?#].*)?$/i.test(
                    x,
                  ),
              )
              const yes =
                /^(reels_watched|watched_reels|reels_watch_history)$/.test(
                  base,
                ) ||
                /^(?:media_)?reels?_watched$/i.test(group) ||
                types.some((x) => /^(reels?|clips)$/i.test(x)) ||
                !!link
              const no = types.some((x) =>
                /^(igtv|live|feed_video|non_reel)$/i.test(x),
              )
              const id = row.view_event_id ?? row.watch_event_id
              const media =
                row.media_id ??
                link?.split(/[?#]/)[0].split('/').filter(Boolean).at(-1)
              const valid = (x) =>
                (typeof x === 'string' && /^[\w-]{1,128}$/.test(x)) ||
                Number.isSafeInteger(x)
              const moment =
                Number(time) < 1e11
                  ? Number(time) * 1000
                  : Number(time) || Date.parse(time)
              let key = valid(id)
                ? 'v' + id
                : valid(media)
                  ? 'm' + JSON.stringify([media, moment])
                  : ''
              if (!key) {
                const wire = JSON.stringify(row, (key, v) =>
                  v && typeof v === 'object' && !Array.isArray(v)
                    ? Object.fromEntries(
                        Object.keys(v)
                          .sort()
                          .map((k) => [k, v[k]]),
                      )
                    : v,
                )
                if (wire.length > 16384) throw Error()
                key = 'row' + wire
              }
              if (!valid(id)) {
                let n = copies.get(key) || 0
                copies.set(key, n + 1)
                if (n && !valid(media)) stats.ambiguous = true
                if (valid(media)) key += ':' + n
              }
              let prior = views.get(key)
              if (prior) {
                duplicates[8]++
                if (!valid(id)) stats.ambiguous = true
                if (valid(id) && moment !== prior.raw) {
                  prior.event.disputed = true
                  stats.ambiguous = true
                  prior.conflict = true
                }
                prior.yes ||= yes
                prior.no ||= no
                prior.event.r = prior.yes && !prior.no && !prior.conflict
                prior.event.other = prior.no && !prior.yes && !prior.conflict
                continue
              }
              let event = add(time, a, yes && !no, '', null, no && !yes)
              if (event) views.set(key, { event, yes, no, raw: moment })
              continue
            }
            let reel = false
            let signature = JSON.stringify([kind, reel, row], (key, obj) =>
              obj && typeof obj === 'object' && !Array.isArray(obj)
                ? Object.fromEntries(
                    Object.keys(obj)
                      .sort()
                      .map((k) => [k, obj[k]]),
                  )
                : obj,
            )
            if (signature.length > 32768) throw Error()
            if (signatures.has(signature)) {
              duplicates[kind]++
              continue
            }
            signatures.add(signature)
            add(time, a, reel)
          }
      }
      if (events.length > before) found.add(kind)
      sourceLabels.push([
        names[kind],
        N(events.length - before) +
          ' records · ' +
          Math.ceil(len / 1024) +
          ' KB',
      ])
      stats.files++
    } catch {
      stats.bad++
    }
  }

  reset()
  for (const f of files) {
    try {
      if (/\.json$/i.test(f.name))
        await ingest(
          f.name,
          f.size,
          async () => new Uint8Array(await f.arrayBuffer()),
        )
      else await zip(f)
    } catch {
      stats.bad++
    }
  }
  events = events.filter((e) => !e.disputed)
  events.sort((a, b) => a.t - b.t || a.k - b.k || a.a.localeCompare(b.a))
  return {
    events,
    stats,
    duplicates,
    chatNames,
    sourceLabels,
    found,
    conflict: owners.size > 1,
  }
}
