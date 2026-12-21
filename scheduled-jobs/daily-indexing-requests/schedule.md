# Daily Google indexing requests (SEO)

- **Task ID:** `daily-indexing-requests`
- **Description:** Request Google indexing for queued URLs, per Search Console property, across work.srb.codes, srb.codes, iloveimg.cv and tentui.com
- **Schedule:** At 02:13 PM, every day
- **Cron expression:** `0 14 * * *`
- **Jitter:** 785 seconds
- **Model:** app default
- **Enabled (before removal):** yes
- **Last run:** 2026-12-13T16:25:34Z
- **Next run (cancelled):** 2026-12-14T08:43:05Z
- **Original prompt file:** `~/.claude/scheduled-tasks/daily-indexing-requests/SKILL.md` (copied to [prompt.md](prompt.md))
- **Removed:** 2026-12-13

## Recreating it

Create a new scheduled task in the Claude desktop app with the cron expression above and paste the contents of [prompt.md](prompt.md) (everything after the frontmatter) as the prompt.
