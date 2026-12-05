import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Build-time extras for index.html and the crawl files:
 *  - fills the absolute URLs (canonical, og:url, og:image) from VITE_SITE_URL, or Vercel's production
 *    URL; if neither is known those tags are dropped rather than guessed
 *  - preloads the Latin Inter font file and preconnects to Supabase, so neither waits on the JS
 *  - writes robots.txt and (when the site URL is known) sitemap.xml
 */
function seo(): Plugin {
  let siteUrl = '';
  let supabaseOrigin = '';
  // Not Disallow: /boards/ — crawlers must be able to fetch those pages to see their noindex header (vercel.json).
  const robotsTxt = () => ['User-agent: *', 'Allow: /', ...(siteUrl ? ['', `Sitemap: ${siteUrl}/sitemap.xml`] : [])].join('\n') + '\n';
  return {
    name: 'flowboard-seo',
    configResolved(config) {
      const env = loadEnv(config.mode, config.envDir || process.cwd(), 'VITE_');
      const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
      siteUrl = (env.VITE_SITE_URL || process.env.VITE_SITE_URL || (vercel ? `https://${vercel}` : '')).replace(/\/+$/, '');
      try {
        supabaseOrigin = env.VITE_SUPABASE_URL ? new URL(env.VITE_SUPABASE_URL).origin : '';
      } catch {
        supabaseOrigin = '';
      }
    },
    transformIndexHtml(html, ctx) {
      const out = siteUrl
        ? html.replaceAll('__SITE_URL__', siteUrl)
        : html.replace(/^.*__SITE_URL__.*\n/gm, '');
      const tags: { tag: string; attrs: Record<string, string | boolean>; injectTo: 'head' }[] = [];
      if (supabaseOrigin) tags.push({ tag: 'link', attrs: { rel: 'preconnect', href: supabaseOrigin, crossorigin: '' }, injectTo: 'head' });
      const font = Object.keys(ctx.bundle ?? {}).find((f) => /inter-latin-wght-normal.*\.woff2$/.test(f));
      if (font) tags.push({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${font}`, crossorigin: '' }, injectTo: 'head' });
      return { html: out, tags };
    },
    configureServer(server) {
      // The dev server would otherwise answer /robots.txt with index.html (its SPA fallback).
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/robots.txt') return next();
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(robotsTxt());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt() });
      if (siteUrl) {
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc></url>\n</urlset>\n`,
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), seo()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    restoreMocks: true,
  },
  build: {
    rollupOptions: {
      output: {
        // Vendor chunks change rarely, so returning visitors keep them cached across app deploys.
        manualChunks(id) {
          if (id.includes('node_modules/@supabase')) return 'supabase';
          if (id.includes('node_modules/react')) return 'react';
        },
      },
    },
  },
});
