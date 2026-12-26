// AfterGlow local ZIP/JSON parser (no network, no storage, no DOM access)
'use strict';

const AG_NAMES = [
  'Liked posts', 'Liked comments', 'Comments', 'Saved posts', 'Following',
  'Followers', 'Story reactions', 'Searches', 'Videos & Reels watched',
  'Posts viewed', 'Your posts', 'Your Reels', 'Your stories', 'Private chats'
];

const AG_PATTERNS = [
  /^(liked_posts|likes_on_posts)$/,
  /^liked_comments$/,
  /^(post_comments|reels_comments|reel_comments|comments|post_and_reel_comments)$/,
  /^saved_(posts|collections_posts|collections|audio)$/,
  /^(following|following_hashtags|close_friends|pending_follow_requests|recent_follow_requests|recently_unfollowed_accounts|recently_unfollowed_profiles)$/,
  /^followers$/,
  /^(story_likes|likes_on_stories|story_polls|story_questions|story_quizzes|story_sliders|story_emoji_sliders|story_sticker_interactions|story_reaction_sticker_reactions|emoji_story_reactions|avatar_story_reactions|story_emoji_reactions|story_avatar_reactions|quick_reactions|polls|questions|quizzes|emoji_sliders|sliders|story_reactions|story_replies|countdowns|stories_likes|story_interactions)$/,
  /^(recent_searches|.*_searches|search_history|searches)$/,
  /^(videos_watched|video_watch_history|reels_watched|watched_reels|reels_watch_history|watch_history|watched_videos|video_views|reels_viewed|videos_you.ve_watched|videos_you_watched|videos_and_reels_watched)$/,
  /^(posts_viewed|posts_you.ve_seen|posts_seen|ads_viewed|ads_clicked|suggested_profiles_viewed|pages_you.ve_viewed)$/,
  /^(posts|your_posts|archived_posts|igtv_videos|profile_photos)$/,
  /^(reels|your_reels)$/,
  /^(stories|your_stories)$/
];

const AG_DEDICATED_REEL_FILE = /^(reels_watched|watched_reels|reels_watch_history)$/;
const AG_EXCLUDED_DIR = /(^|[/])(security_and_login_information|personal_information|payment_information|contacts|passwords|login_and_account_creation|device_information)([/]|$)/i;
const AG_MEDIA_EXT = /\.(jpe?g|png|mp4|webp|mov|aac|m4a|gif|heic)$/i;
const AG_MAX_JSON = 96e6;
const AG_MAX_TOTAL_BYTES = 450e6;
const AG_MAX_PRIVATE_BYTES = 120e6;
const AG_MAX_ROWS = 800000;
const AG_MAX_PRIVATE_ROWS = 250000;
const AG_MAX_CD_BYTES = 32e6;
const AG_MAX_ENTRIES = 180000;
const AG_MAX_PROCESSED = 1000000;
const AG_MAX_FILES = 256;

const AG_CRC_TABLE = Array.from({ length: 256 }, (_, x) => {
  for (let i = 0; i < 8; i++) x = (x & 1) ? (0xedb88320 ^ (x >>> 1)) : (x >>> 1);
  return x >>> 0;
});

function agCrc32(data) {
  let x = -1;
  for (let i = 0; i < data.length; i++) {
    x = AG_CRC_TABLE[(x ^ data[i]) & 255] ^ (x >>> 8);
  }
  return (~x) >>> 0;
}

function agHandle(x) {
  return typeof x === 'string' && /^@?[\w.]{1,30}$/.test(x) && !/^@?\d{7,}$/.test(x)
    ? x.replace(/^@/, '').toLowerCase()
    : '';
}

function agIsReelUrl(x) {
  if (typeof x !== 'string' || x.length > 2048) return false;
  if (/^\/reels?\/[^/?#\s]+/i.test(x)) return true;
  try {
    const u = new URL(x);
    return (u.protocol === 'https:' || u.protocol === 'http:') &&
      /^(www\.)?instagram\.com$/i.test(u.hostname) &&
      /^\/reels?\/[^/?#\s]+/i.test(u.pathname);
  } catch {
    return false;
  }
}

function agSupportsDeflate() {
  try {
    new DecompressionStream('deflate-raw');
    return true;
  } catch {
    return false;
  }
}

function agCreateState(allowChats) {
  return {
    allow: Boolean(allowChats),
    processed: 0,
    sourceLabels: [],
    publicSignatures: new Set(),
    privateSignatures: new Set(),
    seenPublicFiles: new Set(),
    seenPrivateFiles: new Set(),
    duplicates: AG_NAMES.map(() => 0),
    chatNames: new Set(),
    threadAliases: new Map(),
    publicEvents: [],
    privateEvents: [],
    publicFound: new Set(),
    privateFound: new Set(),
    accountIds: new Set(),
    ownerHandles: new Set(),
    primaryOwnerHandle: '',
    accountConflict: false,
    hasVerifiedWatchCoverage: false,
    watchSourceSeen: false,
    htmlExportDetected: false,
    publicStats: { files: 0, skip: 0, media: 0, bad: 0, dup: 0, bytes: 0, entries: 0, inflateError: false, budgetExceeded: false, skippedReasons: { excluded: 0, chatsOff: 0, unrecognized: 0 } },
    privateStats: { files: 0, skip: 0, bad: 0, dup: 0, bytes: 0, budgetExceeded: false },
    reelEventsById: new Map(),
    anonWatchSeq: 0
  };
}

// Walk JSON tokens for chat metadata only; message bodies are never returned.
function agScanChatMetadata(raw, maxRows = AG_MAX_PRIVATE_ROWS) {
  let p = 0;
  const rows = [];
  const pair = [];
  const ws = () => { while (p < raw.length && /\s/.test(raw[p])) p++; };
  const take = (c) => { ws(); if (raw[p++] !== c) throw new Error('Malformed JSON'); };
  function str(keep) {
    const start = p;
    take('"');
    while (p < raw.length) {
      const c = raw[p++];
      if (c === '"') return keep && (p - start) < 512 ? JSON.parse(raw.slice(start, p)) : '';
      if (c === '\\') p++;
    }
    throw new Error('Unterminated string');
  }
  function read(mode, depth = 0) {
    if (depth > 64) throw new Error('Nesting limit');
    ws();
    if (raw[p] === '"') return str(mode === 'keep');
    if (raw[p] === '{') {
      p++; ws();
      const tmp = {};
      if (raw[p] !== '}') {
        while (true) {
          ws();
          const key = str(mode !== 'skip');
          take(':');
          const child = (mode === 'root' && (key === 'participants' || key === 'messages')) ? key
            : ((mode === 'participant' && key === 'name') || (mode === 'message' && (key === 'sender_name' || key === 'timestamp_ms')))
              ? 'keep' : 'skip';
          const val = read(child, depth + 1);
          if (child === 'keep' && (typeof val === 'string' || typeof val === 'number')) tmp[key] = val;
          ws();
          if (raw[p] !== ',') break;
          p++;
        }
      }
      take('}');
      if (mode === 'participant') {
        if (!tmp.name) throw new Error('Missing participant name');
        pair.push(tmp.name);
      }
      if (mode === 'message') {
        if (rows.length >= maxRows) throw new Error('Private row limit');
        rows.push(tmp);
      }
      return;
    }
    if (raw[p] === '[') {
      p++; ws();
      if (raw[p] !== ']') {
        while (true) {
          read(mode === 'messages' ? 'message' : mode === 'participants' ? 'participant' : 'skip', depth + 1);
          ws();
          if (raw[p] !== ',') break;
          p++;
        }
      }
      take(']');
      return;
    }
    const start = p;
    while (p < raw.length && !/[\s,\]}]/.test(raw[p])) p++;
    if (start === p || (p - start) > 50) throw new Error('Bad token');
    if (mode === 'keep') return Number(raw.slice(start, p));
  }
  read('root');
  ws();
  if (p !== raw.length) throw new Error('Trailing tokens');
  return { rows, pair };
}

function agRecordAccountId(state, val, strictConflict = true, isPrimary = false) {
  const h = agHandle(val);
  if (!h) return;
  if (strictConflict) {
    state.accountIds.add(h);
    if (state.accountIds.size > 1) state.accountConflict = true;
  }
  state.ownerHandles.add(h);
  if (isPrimary || !state.primaryOwnerHandle) state.primaryOwnerHandle = h;
}

function agFindHandleInObj(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 5) return '';
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = agFindHandleInObj(item, depth + 1);
      if (found) return found;
    }
    return '';
  }
  const m = obj.string_map_data;
  if (m && typeof m === 'object') {
    for (const [k, v] of Object.entries(m)) {
      if (/^(user\s*name|current\s*username|new\s*username|instagram\s*username|account\s*username|your\s*username)$/i.test(k.trim())) {
        const cand = agHandle(v?.value ?? v);
        if (cand) return cand;
      }
    }
  }
  for (const [k, v] of Object.entries(obj)) {
    if (/^(account_username|current_username|username|owner)$/i.test(k) && typeof v === 'string') {
      const cand = agHandle(v);
      if (cand) return cand;
    }
    if (v && typeof v === 'object' && depth < 5) {
      const found = agFindHandleInObj(v, depth + 1);
      if (found) return found;
    }
  }
  return '';
}

function agNormalizeTimestamp(t) {
  if (typeof t !== 'number' && typeof t !== 'string') return NaN;
  let x = Number(t);
  if (!Number.isFinite(x) && typeof t === 'string' && /^\d{4}-\d\d-\d\d/.test(t)) {
    x = Date.parse(t);
  }
  if (!Number.isFinite(x)) return NaN;
  if (x < 1e11) x *= 1000;
  if (!(x >= Date.UTC(2010, 0) && x < Date.UTC(2100, 0))) return NaN;
  return x;
}

async function agDigestKey(data) {
  if (typeof crypto !== 'undefined' && crypto?.subtle?.digest) {
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return String(agCrc32(data));
}

function agClassifyWatch(row, base, group, m, l, values) {
  const dedicated = AG_DEDICATED_REEL_FILE.test(base) || (/reels?_watched$/.test(group) && !group.includes('video'));
  const typeVals = [
    row.product_type, row.media_product_type, row.type, row.media_type,
    m['Media Type']?.value, m['Product Type']?.value, m.Type?.value, m['Content Type']?.value
  ].filter(v => typeof v === 'string');
  const explicitReel = dedicated ||
    typeVals.some(x => /^(reels?|clips)$/i.test(x)) ||
    [row.href, row.url, l.href, ...values.map(x => x?.href)].some(agIsReelUrl);
  const explicitNonReel = typeVals.some(x => /^(video|igtv|feed|post|story|live|carousel)$/i.test(x));
  if (explicitReel && explicitNonReel) return 'ambiguous';
  if (explicitReel) return 'reel';
  if (explicitNonReel) return 'video';
  return 'unclassified';
}

function agStableStringify(value) {
  return JSON.stringify(value, (_, obj) =>
    obj && typeof obj === 'object' && !Array.isArray(obj)
      ? Object.fromEntries(Object.keys(obj).sort().map(k => [k, obj[k]]))
      : obj
  );
}

async function agIngestEntry(state, path, len, readFn, opts = {}) {
  const isCancelled = opts.isCancelled || (() => false);
  const onProgress = opts.onProgress || (() => {});
  const maxJson = opts.maxJson || AG_MAX_JSON;
  const maxTotal = opts.maxTotal || AG_MAX_TOTAL_BYTES;
  const maxPrivBytes = opts.maxPrivateBytes || AG_MAX_PRIVATE_BYTES;
  const maxRows = opts.maxRows || AG_MAX_ROWS;
  const maxPrivRows = opts.maxPrivateRows || AG_MAX_PRIVATE_ROWS;

  if (isCancelled()) return;
  if (typeof path !== 'string') {
    state.publicStats.skip++;
    return;
  }
  const normPath = path.replace(/\\/g, '/');
  if (normPath.startsWith('/') || /^[A-Za-z]:/.test(normPath) || normPath.includes('\0') || normPath.split('/').includes('..') || normPath.length > 2048) {
    state.publicStats.skip++;
    return;
  }
  const name = normPath.toLowerCase().split('/').pop();
  if (name.endsWith('.html') || name.endsWith('.htm')) {
    state.htmlExportDetected = true;
    state.publicStats.skip++;
    return;
  }
  if (!name.endsWith('.json')) {
    if (AG_MEDIA_EXT.test(name)) state.publicStats.media++;
    return;
  }
  const isPersonalPrimary = /(^|[/])personal_information(_\d+)?\.json$/i.test(normPath);
  const isProfileMeta = isPersonalPrimary || /(^|[/])(instagram_profile_information|account_information|signup_details|account_details)(_\d+)?\.json$/i.test(normPath);
  const isProfileChanges = /(^|[/])profile_changes(_\d+)?\.json$/i.test(normPath);
  if (AG_EXCLUDED_DIR.test(normPath) && !isProfileMeta && !isProfileChanges) {
    state.publicStats.skip++;
    state.publicStats.skippedReasons.excluded++;
    return;
  }
  if (isProfileMeta || isProfileChanges) {
    try {
      if (len > maxJson || (state.publicStats.bytes + len) > maxTotal) {
        state.publicStats.skip++;
        return;
      }
      state.publicStats.bytes += len;
      const data = await readFn();
      if (isCancelled()) return;
      const raw = new TextDecoder('utf-8', { fatal: true }).decode(data).replace(/^\uFEFF/, '');
      const j = JSON.parse(raw);
      if (isProfileChanges) {
        const changes = Array.isArray(j?.profile_profile_change) ? j.profile_profile_change : [];
        const last = changes[changes.length - 1];
        const handle = agHandle(last?.string_map_data?.['New Username']?.value) || agFindHandleInObj(last);
        if (handle) agRecordAccountId(state, handle, false, !state.primaryOwnerHandle);
      } else {
        const handle = agFindHandleInObj(j);
        if (handle) agRecordAccountId(state, handle, isPersonalPrimary, isPersonalPrimary);
      }
    } catch {
      state.publicStats.skip++;
    }
    return;
  }

  const base = name.replace(/(_\d+)?\.json$/, '');
  const isChatPath = /(^|\/)messages\//i.test(normPath) || base === 'message';
  let kind = AG_PATTERNS.findIndex(r => r.test(base));
  if (kind < 0 && /(^|\/)(your_instagram_activity|connections|ads_information|logged_information)\//i.test(normPath)) {
    if (/(^|\/)(story_interactions|story_activities)\//i.test(normPath) && !/^(stories|your_stories)$/.test(base)) kind = 6;
    else if (/(^|\/)(likes|post_likes)\//i.test(normPath)) kind = 0;
    else if (/(^|\/)comments\//i.test(normPath)) kind = 2;
    else if (/(^|\/)saved\//i.test(normPath)) kind = 3;
    else if (/(^|\/)(followers_and_following|connections)\//i.test(normPath)) kind = 4;
    else if (/(^|\/)recent_searches\//i.test(normPath)) kind = 7;
    else if (/(^|\/)ads_and_topics\//i.test(normPath)) kind = /(video|reel)/i.test(base) ? 8 : 9;
    else if (/(^|\/)(content|media)\//i.test(normPath)) kind = 10;
  }
  if (isChatPath) {
    if (!state.allow || !/\/(inbox|message_requests|e2ee_cutover)\/[^/]+\/message(?:_\d+)?\.json$/i.test('/' + normPath)) {
      // Rejected BEFORE decompression when chats are off or not a chat thread file
      if (state.allow) state.privateStats.skip++;
      else {
        state.publicStats.skip++;
        state.publicStats.skippedReasons.chatsOff++;
      }
      return;
    }
    kind = 13;
  }
  if (kind < 0) {
    state.publicStats.skip++;
    state.publicStats.skippedReasons.unrecognized++;
    return;
  }

  // Separate public and private handling (B8)
  if (kind === 13) {
    try {
      if (len > maxJson || (state.privateStats.bytes + len) > maxPrivBytes || state.privateEvents.length >= maxPrivRows) {
        state.privateStats.budgetExceeded = true;
        throw new Error('Private budget exceeded');
      }
      state.privateStats.bytes += len;
      const data = await readFn();
      if (isCancelled()) return;
      const digest = await agDigestKey(data);
      const rawThreadKey = normPath.split('/').at(-2) || 'thread';
      const fileKey = `13_${rawThreadKey}_${len}_${digest}`;
      if (state.seenPrivateFiles.has(fileKey)) {
        state.privateStats.dup++;
        return;
      }
      state.seenPrivateFiles.add(fileKey);
      const raw = new TextDecoder('utf-8', { fatal: true }).decode(data);
      const parsed = agScanChatMetadata(raw, maxPrivRows);
      // R05 / D18: Retain one-to-one threads only; exclude group threads (>2) or invalid metadata
      if (parsed.pair.length !== 2) {
        state.privateStats.skip++;
        return;
      }
      if (!state.threadAliases.has(rawThreadKey)) {
        state.threadAliases.set(rawThreadKey, `Thread ${state.threadAliases.size + 1}`);
      }
      const threadId = state.threadAliases.get(rawThreadKey);
      const before = state.privateEvents.length;
      parsed.pair.forEach(x => state.chatNames.add(x));
      for (const m of parsed.rows) {
        if (++state.processed > AG_MAX_PROCESSED || isCancelled()) throw new Error('Cancelled or row limit');
        const sig = JSON.stringify([threadId, m.timestamp_ms, m.sender_name || '']);
        if (state.privateSignatures.has(sig)) {
          state.duplicates[13]++;
          continue;
        }
        state.privateSignatures.add(sig);
        const t = agNormalizeTimestamp(m.timestamp_ms);
        if (!Number.isFinite(t)) {
          state.privateStats.bad++;
          continue;
        }
        if (state.privateEvents.length >= maxPrivRows) {
          state.privateStats.budgetExceeded = true;
          throw new Error('Private row cap');
        }
        state.privateEvents.push({ t, k: 13, threadId, sender: m.sender_name || '', pair: parsed.pair.slice() });
      }
      if (state.privateEvents.length > before) state.privateFound.add(13);
      state.privateStats.files++;
    } catch {
      state.privateStats.bad++;
    }
    return;
  }

  // Public category ingestion
  try {
    if (len > maxJson || (state.publicStats.bytes + len) > maxTotal || state.publicEvents.length >= maxRows) {
      state.publicStats.budgetExceeded = true;
      throw new Error('Public budget exceeded');
    }
    state.publicStats.bytes += len;
    const data = await readFn();
    if (isCancelled()) return;
    const digest = await agDigestKey(data);
    const isDedicated = kind === 8 && AG_DEDICATED_REEL_FILE.test(base);
    const fileKey = `${kind}_${isDedicated ? 'ded_' : ''}${len}_${digest}`;
    if (state.seenPublicFiles.has(fileKey)) {
      state.publicStats.dup++;
      return;
    }
    state.seenPublicFiles.add(fileKey);

    const raw = new TextDecoder('utf-8', { fatal: true }).decode(data).replace(/^\uFEFF/, '');
    const j = JSON.parse(raw);
    if (j && typeof j === 'object' && !Array.isArray(j)) {
      if (j.account_username) agRecordAccountId(state, j.account_username, true);
      if (j.owner) agRecordAccountId(state, j.owner, true);
      if (kind === 8 && j.complete_coverage === true) state.hasVerifiedWatchCoverage = true;
    }
    if (kind === 8) state.watchSourceSeen = true;

    let groups = Array.isArray(j)
      ? [['', j]]
      : Object.entries(j).filter(([key, v]) => Array.isArray(v) && !/messages|participants|attachments/.test(key));
    if (!groups.length && j && typeof j === 'object') {
      groups = Object.entries(j).flatMap(([key, v]) =>
        (v && typeof v === 'object' && !Array.isArray(v))
          ? Object.entries(v).filter(([k2, v2]) => Array.isArray(v2) && !/messages|participants|attachments/.test(k2)).map(([k2, v2]) => [`${key}.${k2}`, v2])
          : []
      );
    }
    if (!groups.length) {
      if (j && typeof j === 'object' && !Array.isArray(j) && Object.keys(j).length === 0) {
        state.publicStats.skip++;
        return;
      }
      throw new Error('No supported array');
    }

    const before = state.publicEvents.length;
    for (const [group, rows] of groups) {
      for (const row of rows) {
        if (++state.processed % 4096 === 0) {
          onProgress(state.processed);
          await new Promise(r => setTimeout(r, 0));
        }
        if (isCancelled() || state.processed > AG_MAX_PROCESSED) throw new Error('Cancelled or row limit');
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
          state.publicStats.bad++;
          continue;
        }
        if (row.account_username) agRecordAccountId(state, row.account_username, true);

        const m = row.string_map_data || {};
        const listArr = Array.isArray(row.string_list_data) ? row.string_list_data : [];
        const values = Object.values(m);
        if (values.length > 512) {
          state.publicStats.bad++;
          continue;
        }
        const mapTime = m.Time?.timestamp ?? m.time?.timestamp ?? m['Time Watched']?.timestamp ?? m['Saved on']?.timestamp ??
          m.Date?.timestamp ?? m.Timestamp?.timestamp ??
          row.timestamp ?? row.creation_timestamp ?? row.taken_at ?? row.created_at ?? row.media?.[0]?.creation_timestamp ??
          values.find(v => v?.timestamp)?.timestamp ?? row.timestamp_ms;

        // Expand multi-item string_list_data entries when timestamps live inside string_list_data
        const entries = (mapTime == null && listArr.length > 0)
          ? listArr.map(item => ({ item, time: item?.timestamp }))
          : [{ item: listArr[0] || {}, time: mapTime }];

        for (const { item: l, time } of entries) {
          if (time == null || time === '') {
            state.publicStats.skip++;
            continue;
          }
          const t = agNormalizeTimestamp(time);
          if (!Number.isFinite(t)) {
            state.publicStats.bad++;
            continue;
          }
          const hrefHandle = typeof l?.href === 'string'
            ? (l.href.match(/instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{1,30})\/?(?:[?#]|$)/i)?.[1] || '')
            : '';
          const a = [
            m.Author?.value, m['Account Name']?.value, m['Media Owner']?.value,
            m['Media owner']?.value, m['Owner']?.value, m.Username?.value,
            row.author, row.username, (kind === 4 || kind === 5) ? l?.value : null,
            [0, 1, 3, 4, 6, 8].includes(kind) ? row.title : null,
            [0, 1, 3, 4, 5, 6].includes(kind) ? hrefHandle : null
          ].map(agHandle).find(Boolean) || '';

          if (kind === 8) {
            const watchClass = agClassifyWatch(row, base, group, m, l, values);
            const isReel = watchClass === 'reel';
            const eventId = typeof row.view_event_id === 'string' && row.view_event_id.length <= 128
              ? row.view_event_id
              : (typeof row.event_id === 'string' && row.event_id.length <= 128 ? row.event_id : null);

            if (eventId) {
              const existing = state.reelEventsById.get(eventId);
              if (existing) {
                if (watchClass === 'reel' && existing.watchClass !== 'reel') {
                  existing.watchClass = 'reel';
                  existing.r = true;
                } else if (watchClass === 'video' && existing.watchClass === 'reel') {
                  existing.watchClass = 'ambiguous';
                  existing.r = false;
                }
                state.duplicates[8]++;
                continue;
              }
              if (state.publicEvents.length >= maxRows) {
                state.publicStats.budgetExceeded = true;
                throw new Error('Public row limit');
              }
              const ev = { t, k: 8, a, r: isReel, watchClass, eventId };
              state.reelEventsById.set(eventId, ev);
              state.publicEvents.push(ev);
              continue;
            }

            const sig = agStableStringify([8, watchClass, row, l]);
            if (state.publicSignatures.has(sig)) {
              state.duplicates[8]++;
              continue;
            }
            state.publicSignatures.add(sig);
            if (state.publicEvents.length >= maxRows) {
              state.publicStats.budgetExceeded = true;
              throw new Error('Public row limit');
            }
            state.publicEvents.push({ t, k: 8, a, r: isReel, watchClass, eventId: `anon_${++state.anonWatchSeq}` });
            continue;
          }

          const sig = agStableStringify([kind, row, l]);
          if (state.publicSignatures.has(sig)) {
            state.duplicates[kind]++;
            continue;
          }
          state.publicSignatures.add(sig);
          if (state.publicEvents.length >= maxRows) {
            state.publicStats.budgetExceeded = true;
            throw new Error('Public row limit');
          }
          state.publicEvents.push({ t, k: kind, a, r: false });
        }
      }
    }
    if (state.publicEvents.length > before) state.publicFound.add(kind);
    state.sourceLabels.push([AG_NAMES[kind], `${(state.publicEvents.length - before).toLocaleString('en-US')} records · ${Math.ceil(len / 1024)} KB`]);
    state.publicStats.files++;
  } catch {
    state.publicStats.bad++;
  }
}

async function agReadZip(state, file, opts = {}) {
  const isCancelled = opts.isCancelled || (() => false);
  const view = async (p, n) => new DataView(await file.slice(p, p + n).arrayBuffer());
  const u32 = (v, p) => v.getUint32(p, true);
  const u16 = (v, p) => v.getUint16(p, true);
  const u64 = (v, p) => Number(v.getBigUint64(p, true));

  if (file.size < 22) throw new Error('ZIP too small');
  const off = Math.max(0, file.size - 65557);
  let v = await view(off, file.size - off);
  let p = v.byteLength - 22;
  while (p >= 0 && u32(v, p) !== 0x06054b50) p--;
  if (p < 0 || p + 22 + u16(v, p + 20) !== v.byteLength || u16(v, p + 4) || u16(v, p + 6)) {
    throw new Error('Invalid ZIP directory');
  }
  let size = u32(v, p + 12);
  let at = u32(v, p + 16);
  if (size === 0xffffffff || at === 0xffffffff || u16(v, p + 10) === 0xffff) {
    if (off + p >= 20) {
      const loc = await view(off + p - 20, 20);
      if (u32(loc, 0) === 0x07064b50) {
        const z = await view(u64(loc, 8), 56);
        if (u32(z, 0) !== 0x06064b50) throw new Error('Invalid ZIP64');
        size = u64(z, 40);
        at = u64(z, 48);
      }
    }
  }
  if (!Number.isSafeInteger(size) || !Number.isSafeInteger(at) || size > AG_MAX_CD_BYTES || at + size > file.size) {
    throw new Error('ZIP bounds exceeded');
  }
  v = await view(at, size);
  for (p = 0; p < size;) {
    if (isCancelled()) throw new Error('Cancelled');
    if (++state.publicStats.entries > (opts.maxEntries || AG_MAX_ENTRIES)) throw new Error('ZIP entry limit');
    if (u32(v, p) !== 0x02014b50) throw new Error('Bad central header');
    const method = u16(v, p + 10);
    const check = u32(v, p + 16);
    let packed = u32(v, p + 20);
    let len = u32(v, p + 24);
    let pos = u32(v, p + 42);
    const a = p + 46;
    const b = a + u16(v, p + 28);
    const e = b + u16(v, p + 30);
    const name = new TextDecoder().decode(new Uint8Array(v.buffer, v.byteOffset + a, b - a));
    const encrypted = u16(v, p + 8) & 1;
    for (let j = b; j + 4 <= e; j += 4 + u16(v, j + 2)) {
      if (u16(v, j) === 1) {
        let k = j + 4;
        if (len === 0xffffffff) { len = u64(v, k); k += 8; }
        if (packed === 0xffffffff) { packed = u64(v, k); k += 8; }
        if (pos === 0xffffffff) pos = u64(v, k);
      }
    }
    p = e + u16(v, p + 32);

    await agIngestEntry(state, name, len, async () => {
      if (!Number.isSafeInteger(pos) || pos < 0 || !Number.isSafeInteger(len) || !Number.isSafeInteger(packed) ||
          encrypted || (method !== 0 && method !== 8) || packed > 100e6) {
        throw new Error('Unsupported entry');
      }
      const h = await view(pos, 30);
      const q = pos + 30 + u16(h, 26) + u16(h, 28);
      if (u32(h, 0) !== 0x04034b50 || (u16(h, 6) & 1) || u16(h, 8) !== method || q + packed > at || u16(h, 26) > 2048) {
        throw new Error('Header mismatch');
      }
      const localName = new TextDecoder().decode(await file.slice(pos + 30, pos + 30 + u16(h, 26)).arrayBuffer());
      if (localName !== name) throw new Error('Filename mismatch');
      let stream = file.slice(q, q + packed).stream();
      if (method && !agSupportsDeflate()) {
        state.publicStats.inflateError = true;
        throw new Error('No deflate support');
      }
      if (method) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
      const reader = stream.getReader();
      const buf = new Uint8Array(len);
      let n = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (isCancelled()) { await reader.cancel(); throw new Error('Cancelled'); }
        if (done) break;
        if (n + value.length > len) { await reader.cancel(); throw new Error('Size mismatch'); }
        buf.set(value, n);
        n += value.length;
      }
      if (n !== len || agCrc32(buf) !== check) throw new Error('CRC mismatch');
      return buf;
    }, opts);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AG_NAMES, AG_PATTERNS, agCrc32, agHandle, agIsReelUrl, agCreateState,
    agScanChatMetadata, agNormalizeTimestamp, agClassifyWatch, agIngestEntry, agReadZip
  };
}

// AfterGlow dedicated terminable parser worker (versioned message contract)
'use strict';

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || msg.v !== 1 || msg.op !== 'parse' || typeof msg.jobId !== 'number' || !Array.isArray(msg.files)) {
    return;
  }
  const jobId = msg.jobId;
  const state = agCreateState(Boolean(msg.allowChats));
  try {
    for (let i = 0; i < msg.files.length; i++) {
      const f = msg.files[i];
      self.postMessage({ v: 1, jobId, type: 'progress', text: `Reading part ${i + 1} of ${msg.files.length} locally…` });
      if (/\.json$/i.test(f.name)) {
        await agIngestEntry(state, f.name, f.size, async () => new Uint8Array(await f.arrayBuffer()), {
          onProgress: (n) => self.postMessage({ v: 1, jobId, type: 'progress', text: `${n.toLocaleString('en-US')} records checked on device…` })
        });
      } else {
        await agReadZip(state, f, {
          onProgress: (n) => self.postMessage({ v: 1, jobId, type: 'progress', text: `${n.toLocaleString('en-US')} records checked on device…` })
        });
      }
    }
    self.postMessage({
      v: 1,
      jobId,
      type: 'done',
      result: {
        publicEvents: state.publicEvents,
        privateEvents: state.privateEvents,
        publicFound: [...state.publicFound],
        privateFound: [...state.privateFound],
        publicStats: state.publicStats,
        privateStats: state.privateStats,
        duplicates: state.duplicates,
        sourceLabels: state.sourceLabels,
        chatNames: [...state.chatNames],
        accountConflict: state.accountConflict,
        accountVerified: state.accountIds.size === 1,
        detectedOwnerHandle: !state.accountConflict ? (state.primaryOwnerHandle || (state.ownerHandles.size === 1 ? [...state.ownerHandles][0] : [...state.ownerHandles][0] || '')) : '',
        hasVerifiedWatchCoverage: state.hasVerifiedWatchCoverage,
        watchSourceSeen: state.watchSourceSeen
      }
    });
  } catch (err) {
    self.postMessage({ v: 1, jobId, type: 'error', reason: err?.message || 'Parse failed' });
  }
};

