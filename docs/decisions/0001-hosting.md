# 0001: Hosting

Date: 2026-09-30

Private GitHub repo, deployed by Cloudflare Pages from `main` (production) and from every other branch (preview).

Checked on 2026-09-30:
- GitHub Free: 2,000 Actions minutes a month for private repos. GitHub Pages needs a public repo on this plan.
- Cloudflare Pages Free: 500 builds a month, one at a time, 20,000 files, 25 MiB per file, unlimited previews, private repos supported.
- No bandwidth cap is stated on Cloudflare's Pages limits page. Recheck before launch.

Build command `npm run build`, output `dist`, Node 22.
