# TentUI: build one sprint component + PR (twice daily)

- **Task ID:** `tentui-daily-component`
- **Description:** Take the next To Do story from TentUI Sprint 2 in Jira, build a polished component with preview/demo/docs, open one PR.
- **Schedule:** At 10:00 AM and 06:00 PM, every day
- **Cron expression:** `0 10,18 * * *`
- **Jitter:** 228 seconds
- **Model:** claude-opus-5-5
- **Enabled (before removal):** yes
- **Last run:** 2026-12-13T16:25:34Z
- **Next run (cancelled):** 2026-12-14T04:33:48Z
- **Original prompt file:** `~/.claude/scheduled-tasks/tentui-daily-component/SKILL.md` (copied to [prompt.md](prompt.md))
- **Removed:** 2026-12-13

## Recreating it

Create a new scheduled task in the Claude desktop app with the cron expression above and paste the contents of [prompt.md](prompt.md) (everything after the frontmatter) as the prompt.
