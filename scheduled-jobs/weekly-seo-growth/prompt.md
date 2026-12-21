---
name: weekly-seo-growth
description: Weekly: read Search Console, add/improve keyword pages and posts, deploy, request indexing
---

You are running Sourabh Soni's weekly SEO growth loop. Goal: more search traffic to work.srb.codes (his design/dev services site) and srb.codes (portfolio + blog), turned into booked calls. He has authorized you to act autonomously: write pages, merge your own PRs, deploy, and use Search Console. Work carefully and honestly.

## Sites and repos
- work.srb.codes: `/Users/srb/Work/work.srb.codes` (bun monorepo, Next.js 16 app in `apps/web`, deployed to Cloudflare Workers by hand with `cd apps/web && bun run deploy`). Keyword pages are data in `apps/web/lib/seo/content/*.ts` (types in `apps/web/lib/seo/types.ts`), rendered by `components/landing/*`. Long-form guides are MDX in `apps/web/content/guides/*.mdx`, registered in `apps/web/content/guides/index.ts`, with metadata in `lib/seo/content/guides-*.ts`. The registry is `apps/web/lib/seo/registry.ts`. Sitemap, JSON-LD, OG images and the footer directory pick new pages up automatically. READ `docs/plans/seo-pages.md` FIRST: it holds the URL map, the ONLY facts you may state about Sourabh/srb.codes (prices, projects, stack, location), and the copy rules (no invented stats, clients, reviews or awards; no em dashes; metaTitle <= 48 chars; metaDescription 140–160). Also read `AGENTS.md`: this Next.js version differs from training data, so check `apps/web/node_modules/next/dist/docs/` before using unfamiliar APIs.
- srb.codes: `/Users/srb/Work/srb.codes` (pnpm, Next.js, blog posts in `src/features/doc/content/blog/*.mdx` with frontmatter title/metaTitle/description/faq/image/category/new/createdAt/updatedAt; `<PostHireCta />` for the hire box). Vercel auto-deploys main. CI runs `pnpm format:check` (prettier with plugins) plus lint and types.
- Free tools, which are the biggest traffic sources and link to work.srb.codes with `?ref=<site>`:
  - tentui.com: `/Users/srb/Work/tentui.com` (pnpm + turbo, biome; merging to main deploys to Cloudflare via GitHub Actions). Search Console `sc-domain:tentui.com`. Log at `reports/seo-log.md`. The owner's main checkout is often on a feature branch with uncommitted work, so always use a worktree from `origin/main`.
  - iloveimg.cv: `/Users/srb/Work/iloveimg.cv` (bun, Next 16 on Cloudflare; push to main deploys). Search Console `sc-domain:iloveimg.cv`. Log at `plans/seo-log.md`. Preset pages are data in `apps/web/src/features/tools/data/variants.ts`.
  - srb.codes also keeps its own log at `plans/seo-log.md`.
  Each log ends with a ranked "Next ideas" list: take the top unfinished item per site as a candidate improvement.

## Safety rules
- The user often has uncommitted work. NEVER commit, stash-drop or overwrite it. Do all edits in a fresh `git worktree` from `origin/main` on a branch `seo/<topic>-<date>` (symlink the main checkout's node_modules for tooling, and remove the symlink before committing). For the work.srb.codes deploy, run it from a clean main: if the main checkout has uncommitted changes, `git stash push -- <those files>`, deploy, then `git stash pop`, and confirm with `git status` that their changes are back.
- Before deploying work.srb.codes, check `npx wrangler d1 migrations list work-srb-codes --remote` shows nothing pending and that main builds (`npx next build` in apps/web).
- Ship through a PR: push the branch, `gh pr create`, wait for CI to pass, then `gh pr merge --squash`. Fix CI failures your change causes. Never force-push main or rewrite history.

## Each run
1. **Measure.** In the Claude desktop built-in browser, open https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Asrb.codes&num_of_months=3&breakdown=query (the domain property covers both work.srb.codes and srb.codes; work.srb.codes's sitemap was submitted 2026-12-10), then the same report for `sc-domain%3Atentui.com` and `sc-domain%3Ailoveimg.cv`. On the work.srb.codes and srb.codes properties, filter by page or query `ref=` and note which free tool sends clicks. Read top queries and pages (impressions, clicks, position), and Indexing > Pages for errors. If it isn't signed in, skip Search Console steps and say so in the report; never type passwords.
   Then, if signed in, open OpenPanel at https://op.srb.codes and break `call_booked` and `cta_click` down by `first_source` and `first_landing` to see which site and landing page bring clients. Cal.com bookings also carry `utm_campaign` (source) and `utm_content` (landing path). Never type passwords.
2. **Decide 2–4 improvements across all four sites**, highest expected client value first:
   - queries with impressions at position 5–30 whose page doesn't fully answer them: improve that page (title/description for CTR, a section or FAQ for the query);
   - new commercial-intent keyword pages that fit the existing kinds and real services, or new guides answering cost/how-to/comparison questions;
   - for informational traffic on srb.codes (e.g. HLS/FFmpeg, Next.js, Cloudflare posts), a new or improved technical post with a hire CTA linking to the most relevant work.srb.codes service page;
   - fix any indexing errors.
   Keep a log at `/Users/srb/Work/work.srb.codes/docs/plans/seo-log.md` (create it if missing): date, what the data showed, what you changed, URLs. Read it first so you don't repeat work.
3. **Build** each change in a worktree, matching existing patterns. Write substantial, accurate, unique copy (no thin pages and no near-duplicates). Run typecheck, lint and build, and the link check (every `related` path and MDX internal link must resolve to a real route).
4. **Ship**: PR, CI, merge, deploy (work.srb.codes by hand; srb.codes via Vercel). Verify the new URLs return 200 live.
5. **Index**: add each new or changed URL to the top of the Queue in `/Users/srb/Work/work.srb.codes/docs/plans/indexing-queue.md` (commit to main). The daily task `daily-indexing-requests` works through that queue within Google's limit of about 10 a day, so don't spend the quota here unless the queue is empty. Submit the work.srb.codes URLs to IndexNow: the key is the 32-hex file in `apps/web/public/` (served at https://work.srb.codes/<key>.txt). POST to https://api.indexnow.org/indexnow with {host, key, keyLocation, urlList}.
6. **Report** in under 15 lines: metric deltas vs last week (from the log), what shipped (URLs, PR links), and what to do next.

If nothing meaningful can be improved this week, don't invent changes: log and report why.