# Team Kanban (Flowboard)

A team kanban board built with React, TypeScript, Vite and Supabase.

## Setup

1. Install Node.js 20+ and run `npm install`.
2. Create a Supabase project and apply the SQL files in `supabase/migrations` in order.
3. Copy `.env.example` to `.env` and fill in your project URL and publishable key.
4. Run `npm run dev` and open http://localhost:5173.

Never commit `.env` or any Supabase secret/service-role key.

## SEO and sharing

`index.html` carries the title, description, Open Graph/Twitter tags and icons. At build time
`vite.config.ts` fills the absolute URLs (canonical, `og:url`, `og:image`) from `VITE_SITE_URL`, or from
Vercel's production domain, and writes `robots.txt` and `sitemap.xml`. If no site URL is known those tags and
the sitemap are left out. `vercel.json` marks `/boards/*` as `noindex` and returns a real 404 for unknown paths.

## Scripts

- `npm run dev` – start the dev server
- `npm run build` – check colour contrast, type-check, build, then check the initial-load size budget
- `npm test` – run the unit, component and regression tests once (Supabase is mocked; no `.env` needed). `npm run test:watch` re-runs on change
- `npm run check:contrast` – WCAG contrast of the colour tokens
- `npm run preview` – preview the production build

## License

MIT
