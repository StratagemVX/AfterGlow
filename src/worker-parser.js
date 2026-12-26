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
