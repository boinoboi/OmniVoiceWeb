// Node-only shim: app speech code passes device 'wasm' (its dtype key). Node transformers has no 'wasm' device, so map it to 'cpu'. dtype stays the app's q8.
// Caps ORT intra-op threads at 12 (task limit); default spawned ~24 threads on 12 pinned CPUs.
import * as hf from '@huggingface/transformers'
export * from '@huggingface/transformers'
export const pipeline = (task, model, opts = {}) =>
  hf.pipeline(task, model, {
    ...opts,
    ...(opts.device === 'wasm' ? { device: 'cpu' } : {}),
    session_options: { intraOpNumThreads: 12, interOpNumThreads: 1, ...(opts.session_options ?? {}) },
  })
