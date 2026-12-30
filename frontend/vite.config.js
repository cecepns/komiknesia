import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.jpg', 'apple-touch-icon.png'],
      manifest: {
        name: 'KingKomik',
        short_name: 'KingKomik',
        description: 'Baca komik, manga, manhwa, dan manhua bahasa Indonesia di KingKomik.',
        theme_color: '#FBF8F1',
        background_color: '#FBF8F1',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        mode: 'development',
        navigateFallbackDenylist: [/^\/admin/, /^\/login/],
      },
    }),
  ],
})
