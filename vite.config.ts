import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
const base = process.env.BASE_PATH ?? (repo ? `/${repo}/` : '/')

const shortcut = (name: string, route: string) => ({
  name,
  url: `./#/${route}`,
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
})

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      // 'prompt' without a prompt: a new version waits until the app is closed. Taking over at once
      // deletes the old files under an open page, and its next tab then fails to load.
      registerType: 'prompt',
      manifest: {
        name: 'OmniVoice Web',
        short_name: 'OmniVoice',
        description:
          'Multilingual zero-shot text-to-speech that runs fully local in your browser on WebGPU.',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        shortcuts: [
          shortcut('Speak', 'speak'),
          shortcut('Listen', 'listen'),
          shortcut('Translate', 'translate'),
          shortcut('Converse', 'converse'),
        ],
      },
      workbox: {
        importScripts: ['coi.js'],
        clientsClaim: true, // the first visit must be controlled at once to work offline
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{html,js,css,svg,json,png,woff2,webmanifest}'],
        globIgnores: ['ort/**', 'ort-tjs/**', 'coi.js'],
        maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /\/ort(-tjs)?\//.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'omnivoice-runtime',
              rangeRequests: true,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  build: { target: 'esnext' },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
