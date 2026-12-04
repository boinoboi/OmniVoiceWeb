interface TransformersEnv {
  allowLocalModels: boolean
  useBrowserCache: boolean
  backends: { onnx: { wasm?: { wasmPaths?: unknown; proxy?: boolean } } }
}

export const configureTransformers = (env: TransformersEnv, base: string): void => {
  env.allowLocalModels = false
  env.useBrowserCache = true
  const wasm = (env.backends.onnx.wasm ??= {})
  wasm.wasmPaths = `${base}ort-tjs/`
  wasm.proxy = false
}
