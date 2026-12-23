import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

declare const process: { env: Record<string, string | undefined> };

/** Share images need an absolute address: SITE_URL if set, otherwise the Vercel production domain. */
const site = (process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/$/, '');
const siteUrl: Plugin = { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE%', site) };

export default defineConfig({
  plugins: [react(), siteUrl],
  assetsInclude: ['**/*.bin'],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
