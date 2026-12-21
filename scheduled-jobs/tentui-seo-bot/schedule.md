# TentUI SEO bot

- **Task ID:** `tentui-seo-bot`
- **Description:** Daily SEO bot for tentui.com: measure visitors in OpenPanel, find opportunities with Haiku/Sonnet subagents, ship at most one SEO PR.
- **Schedule:** At 06:35 AM, every day
- **Cron expression:** `30 6 * * *`
- **Jitter:** 279 seconds
- **Model:** app default
- **Enabled (before removal):** yes
- **Last run:** 2026-12-13T16:25:34Z
- **Next run (cancelled):** 2026-12-14T01:04:39Z
- **Original prompt file:** `~/.claude/scheduled-tasks/tentui-seo-bot/SKILL.md` (copied to [prompt.md](prompt.md))
- **Removed:** 2026-12-13

## Recreating it

Create a new scheduled task in the Claude desktop app with the cron expression above and paste the contents of [prompt.md](prompt.md) (everything after the frontmatter) as the prompt.
