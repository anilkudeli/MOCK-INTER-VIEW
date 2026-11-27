import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function getApiPrefixPattern(apiUrl) {
  if (!apiUrl) return null
  try {
    const parsedUrl = new URL(apiUrl, 'https://same-origin.invalid')
    const path = parsedUrl.pathname.replace(/\/+$/, '')
    if (!path) return null
    const prefix = parsedUrl.origin === 'https://same-origin.invalid'
      ? `https?://[^/]+${escapeRegex(path)}`
      : `${escapeRegex(parsedUrl.origin)}${escapeRegex(path)}`
    return `^${prefix}(?:/|\\?|$)`
  } catch {
    return null
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, '')
  const apiPrefix = getApiPrefixPattern(env.VITE_API_URL?.trim())
  const apiPattern = apiPrefix ? new RegExp(apiPrefix) : null
  const authPattern = apiPrefix
    ? new RegExp(`${apiPrefix}[^?]*(?:auth|login|register|logout|token|password|verify|session)(?:/|\\?|$)`, 'i')
    : null
  const profilePattern = apiPrefix
    ? new RegExp(`${apiPrefix}[^?]*(?:profile|profiles|account|me)(?:/|\\?|$)`, 'i')
    : null
  const runtimeCaching = [
    ...(authPattern ? [{
      urlPattern: authPattern,
      method: 'GET',
      handler: 'NetworkOnly',
    }] : []),
    ...(profilePattern ? [{
      urlPattern: profilePattern,
      method: 'GET',
      handler: 'NetworkFirst',
      options: {
        cacheName: 'api-profile',
        networkTimeoutSeconds: 3,
        expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 },
        cacheableResponse: { statuses: [0, 200] },
      },
    }] : []),
    ...(apiPattern ? [{
      urlPattern: apiPattern,
      method: 'GET',
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'api-lists',
        expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 },
        cacheableResponse: { statuses: [0, 200] },
      },
    }] : []),
  ]

  return {
    build: {
      manifest: true,
      sourcemap: false,
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'pwa-icon-192.svg', 'pwa-icon-512.svg'],
        manifest: {
          id: '/',
          name: 'Employment Platform',
          short_name: 'Employment',
          description: 'Find employment, training and career development opportunities.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#f8fafc',
          theme_color: '#2563eb',
          icons: [
            { src: '/pwa-icon-192.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any maskable' },
            { src: '/pwa-icon-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          navigateFallback: 'index.html',
          navigateFallbackAllowlist: [/^(?!\/api(?:\/|$)).*/],
          runtimeCaching,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(root, './src'),
        '@components': path.resolve(root, './src/components'),
        '@pages': path.resolve(root, './src/pages'),
        '@routes': path.resolve(root, './src/routes'),
        '@services': path.resolve(root, './src/services'),
      },
    },
  }
})
