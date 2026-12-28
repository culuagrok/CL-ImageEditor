import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Subfolder on GitHub Pages. Change to '/' when moving to a custom domain.
const base = '/CL-ImageEditor/'

export default defineConfig({
  base,
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      workbox: {
        // Receives images from the Android share menu (see public/share-target-sw.js)
        importScripts: ['share-target-sw.js'],
      },
      manifest: {
        id: base,
        name: 'CL Image Editor',
        short_name: 'CL Image',
        description: 'Combine and crop images on your device. Nothing is uploaded.',
        lang: 'en',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#232322',
        theme_color: '#232322',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        share_target: {
          action: base + 'share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'images', accept: ['image/*'] }] },
        },
      },
    }),
  ],
})
