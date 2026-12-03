# TentUI SEO Bot — Scheduled Job Plan

Date: 2026-12-03
Goal: grow daily unique visitors on tentui.com, measured in OpenPanel (op.srb.codes).
Baseline (OpenPanel, unique `screen_view` users, 2026-11-26 → 12-03): **~36/day** (min 17, max 79, 293 total).

---

## 1. Shape of the job

One local scheduled task, `tentui-seo-bot`, runs daily (e.g. 06:30 IST, clear of
`tentui-daily-component`). The top-level session is a thin **orchestrator** that
reads state, delegates, decides, and writes the log. All heavy lifting goes to
subagents with an explicit `model`:

| Role | Model | Count | Why |
| --- | --- | --- | --- |
| Metrics puller | Haiku | 1 | curl + JSON summarising, no judgement |
| Page auditors | Haiku | 3–5 in parallel | each checks a slice of sitemap URLs against a fixed checklist |
| SERP / keyword scout | Haiku | 2–3 in parallel | WebSearch on assigned seed keywords, return compact table |
| Strategist | Sonnet | 1 | ranks opportunities from the compact outputs, picks today's action |
| Implementer | Sonnet | 1 | writes the content / code change in a worktree, opens one PR |
| Reviewer | Haiku | 1 | checks the PR diff against the SEO checklist + house rules |

Token rules baked into the prompt:
- Subagents return **≤ 40-line structured summaries** (tables/JSON), never raw HTML or page dumps.
- Everything already learned lives in state files (below); agents read state first and skip known work.
- At most one Sonnet implementer per run; one PR per day.
- Hard stop: if the queue is empty or the day's action is done, end the run.

## 2. State (durable, in repo under `reports/seo-bot/`, gitignored or on a `seo-bot-data` branch)

- `metrics/YYYY-MM-DD.json` — daily visitors, top entry pages, referrers, countries, devices.
- `audit.json` — per-URL last audit date + open issues (title length, meta description, canonical, OG image, JSON-LD, H1, internal links in/out, broken links, LCP-heavy media).
- `keywords.json` — keyword → intent, our ranking URL (if any), competitors seen, status (idea / targeted / published).
- `actions.jsonl` — every change shipped: date, PR, URLs touched, hypothesis. Used for before/after impact checks at +14 and +28 days.
- `weekly/YYYY-Www.md` — weekly report.

## 3. Daily run (orchestrator steps)

1. **Load state** and today's weekday theme.
2. **Metrics (Haiku)** — OpenPanel export API (`https://op.srb.codes/api/export/charts` and `/export/events`), headers `openpanel-client-id` / `openpanel-client-secret` loaded from the secret file. Pull yesterday + 28-day trend, top entry pages, referrers. Write `metrics/…json`.
3. **Impact check (Haiku)** — for actions 14/28 days old, compare entry-page visitors before vs after; mark win / flat / loss in `actions.jsonl`.
4. **Theme work** (fan-out per the weekly calendar below).
5. **Strategist (Sonnet)** — given compact outputs + state, choose ONE action with the best expected traffic per effort; write the brief.
6. **Implementer (Sonnet)** — worktree off `origin/main`, branch `seo/<date>-<slug>`, make the change, run `pnpm check`, `pnpm check-types`, build the registry if needed, open a PR. **Never merge, push to main, or deploy.**
7. **Reviewer (Haiku)** — checks the diff; implementer fixes blockers.
8. **Log** — append to `actions.jsonl`, update state, print a 5-line summary (visitors yesterday vs 7-day avg, action taken, PR link).

## 4. Weekly calendar

| Day | Theme | Typical output |
| --- | --- | --- |
| Mon | Technical audit | Haiku auditors sweep sitemap slice → fix PR (meta, canonical, JSON-LD, internal links, sitemap dates) |
| Tue | Content: new guide | Implementation-guide blog post targeting a researched long-tail query (e.g. "shadcn loading button"), linking to the real component |
| Wed | On-page optimisation | Rewrite titles/descriptions/intro/FAQ on the pages with traffic but weak engagement |
| Thu | Content: new guide or comparison/hub page | e.g. "React animated components for shadcn" hub linking related components |
| Fri | Distribution drafts | Drafts for Reddit/X/dev.to/HN/shadcn directory submissions saved to `reports/seo-bot/drafts/` — **you post them**, the bot never does |
| Sat | Internal linking + llms.txt/RSS refresh | Cross-links between components, blocks, blog; keep `llms.txt` and `llms-full.txt` current |
| Sun | Weekly report | `weekly/…md`: trend, wins/losses, next week's queue (no PR) |

## 5. Guardrails

- Quality over volume: no mass-generated thin pages, no keyword stuffing, no doorway pages. Every page has to solve a real problem using real TentUI code (Google's helpful-content and scaled-content-abuse rules).
- No automated posting, commenting, link buying, or outreach emails. Drafts only.
- No fake or bot traffic. The metric has to come from real visitors.
- Follow `apps/web/AGENTS.md` content rules ("free and source-available", FAQ last, `updatedAt` bumps, `STATIC_PAGE_UPDATED_AT` in `sitemap.ts`).
- Max 1 open bot PR at a time. If the previous one is still unmerged, Tue–Thu content work goes to drafts instead of a new PR.

## 6. Secrets

- Store the OpenPanel read client in `~/.config/tentui-seo-bot/openpanel.env` (`chmod 600`), outside the repo. The task prompt only references the path.
- The secret was pasted into chat, so **rotate it in OpenPanel** after setup and update the file.
- Make sure the client is **read-only** (it shouldn't be the tracking client; it isn't, since the site uses a different ID).

## 7. Gaps worth closing (big impact on the bot's intelligence)

1. **Google Search Console API** (service account, read-only). OpenPanel shows visits, not queries, impressions, or positions. GSC is the single biggest upgrade: the strategist can target pages ranking 5–20 with high impressions.
2. **Bing Webmaster + IndexNow**: ping on each merged content PR (a small post-deploy script you run, not the bot).
3. OpenPanel custom events for `copy_install_command` and `github_click` (check `lib/events.ts`), so the bot can optimise for engaged visitors, not just raw ones.

## 8. Realistic expectations

At ~36/day, compounding SEO typically shows up after 6–12 weeks per page. A target of **100/day by ~March 2027** and **165/day (≈5k/month) by mid-2027** is consistent with `traffic-plan-5000-monthly-unique-visitors.md`. The bot reports progress against these targets every Sunday.
