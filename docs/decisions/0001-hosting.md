# 0001: Hosting

Date: 2026-09-30, revised 2026-10-01

Private GitHub repo, deployed by Cloudflare from `main` (production) and from every other branch (preview).

Revised 2026-10-01: the project runs as a Cloudflare Worker serving static files, not as a Pages project. Cloudflare's shared "Create" screen made a Worker, and it does the same job for a site with no server code, so we kept it. The settings live in `wrangler.jsonc`: the site is the `dist` folder, and the `previews` block lets branches other than `main` build a preview.

Checked on 2026-09-30:
- GitHub Free: 2,000 Actions minutes a month for private repos. GitHub Pages needs a public repo on this plan.

Checked on 2026-10-01 (Cloudflare Workers docs):
- Requests for static files are free and unlimited, and storing them costs nothing. Charges apply only to requests that run Worker code, and this project has none.
- Workers Builds, Free plan: 3,000 build minutes a month, one build at a time, 20 minutes per build. A build of this project takes under a minute.
- `wrangler preview`, which Cloudflare runs for branch builds, is labelled open beta. If it breaks, previews stop; production is not affected.

Not checked: the per-file size and file-count limits for static files on Workers. The site is 22 files, the largest about 1.2 MB, so this is unlikely to matter. Recheck before launch.

Build command `npm run build`, Node 22 or later. The Cloudflare build ran on Node 24 and passed.
