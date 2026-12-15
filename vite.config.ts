import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// Shown in Settings so the user can tell which build their phone is running.
function appVersion(): string {
  const date = new Date().toISOString().slice(0, 10);
  try {
    return `${date} · ${execSync('git rev-parse --short HEAD').toString().trim()}`;
  } catch {
    return date;
  }
}

// Served from https://<user>.github.io/bridge-tutor/ — override with BASE=/ for local preview.
const base = process.env.BASE ?? '/bridge-tutor/';

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bridge Tutor',
        short_name: 'Bridge',
        description: '2/1 Game Force bridge tutor',
        theme_color: '#0f3d2e',
        background_color: '#0f3d2e',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'] },
    }),
  ],
});
