import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))

function copy(src, dest, wanted) {
  if (!existsSync(src)) {
    console.warn(`[copy-ort] ${src} not found, skipping`)
    return
  }
  mkdirSync(dest, { recursive: true })
  let count = 0
  for (const file of readdirSync(src)) {
    if (!wanted.test(file)) continue
    cpSync(join(src, file), join(dest, file))
    count++
  }
  console.log(`[copy-ort] copied ${count} runtime files -> ${dest}`)
}

copy(
  join(root, 'node_modules', 'onnxruntime-web', 'dist'),
  join(root, 'public', 'ort'),
  /^ort-wasm-simd-threaded.*\.(wasm|mjs)$/,
)
copy(
  join(root, 'node_modules', '@huggingface', 'transformers', 'node_modules', 'onnxruntime-web', 'dist'),
  join(root, 'public', 'ort-tjs'),
  /^ort-wasm-simd-threaded(\.asyncify)?\.(wasm|mjs)$/,
)
