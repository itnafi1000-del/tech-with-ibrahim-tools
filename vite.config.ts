import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

const isGitHubPages = process.env.GITHUB_PAGES === 'true';
const isTauri = Boolean(process.env.TAURI_ENV_PLATFORM);
const skipCloudflare = isGitHubPages || isTauri;
const rawBase = process.env.VITE_BASE_PATH || (isGitHubPages ? '/tech-with-ibrahim-tools/' : '/');
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base,
  ...(isTauri
    ? {
        clearScreen: false,
        server: {
          port: 5173,
          strictPort: true,
        },
      }
    : {}),
  plugins: [
    react(),
    tailwindcss(),
    ...(skipCloudflare ? [] : [cloudflare({ viteEnvironment: { name: 'worker' } })]),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.svg', 'icons/*.png', 'vendor/tesseract/*'],
      manifest: {
        name: 'Tech With Ibrahim Tools',
        short_name: 'TWI Tools',
        description:
          '100% Free Offline-First Hybrid Utility, PDF, Studio & Bangladesh Tools Platform',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        icons: [
          {
            src: `${base}icons/icon-192.png`,
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: `${base}icons/icon-512.png`,
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: `${base}icons/icon-maskable-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: `${base}icons/icon.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,wasm,mjs}'],
        globIgnores: ['**/ort-wasm-*.wasm'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/^\/api\//, /^\/s\//],
        runtimeCaching: [
          {
            urlPattern: /ort-wasm-.*\.wasm/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'twi-offline-pack-v1',
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/tessdata\.projectnaptha\.com\/4\.0\.0\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'twi-offline-pack-v1',
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/(?:staticimgly\.com|cdn\.jsdelivr\.net\/npm\/@imgly\/background-removal).*$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'twi-offline-pack-v1',
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  ...(skipCloudflare
    ? {}
    : {
        environments: {
          worker: {
            build: {
              sourcemap: true,
            },
          },
        },
      }),
});
