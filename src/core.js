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
  allow = $('chats').checked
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
function handle(x) {
  return typeof x === 'string' &&
    /^@?[\w.]{1,30}$/.test(x) &&
    !/^@?\d{7,}$/.test(x)
    ? x.replace(/^@/, '').toLowerCase()
    : ''
}
