---
name: tentui-daily-component
description: Take the next To Do story from TentUI Sprint 2 in Jira, build a polished component with preview/demo/docs, open one PR.
---

You are building ONE new TentUI component today, end to end, and opening ONE pull request. Work carefully and to a senior design-engineer standard: the result must be polished, professional, beautifully written code with a great preview.

## Context
- Repo: /Users/srb/Work/tentui.com (GitHub sourabhs701/tentui.com, default branch main). pnpm + turbo monorepo; site is apps/web (Next.js — read apps/web/AGENTS.md first; this Next.js version differs from your training data, check node_modules/next/dist/docs when unsure). Also read CONTRIBUTING.md.
- Jira: Atlassian connector, cloudId 0f5c8800-3229-4e8d-b54d-8daed63b5f71, project TNT, board 38, sprint "TentUI Sprint 2" (id 71). Load Jira tools via ToolSearch (searchJiraIssuesUsingJql, getJiraIssue, transitionJiraIssue, addOrEditJiraIssueComment).
- Status mapping: building or PR open → In Progress; merged → Done (Srb merges; never merge yourself, never push to main, never deploy to production, never run `pnpm deploy`). The only Cloudflare deploy allowed is the throwaway PR preview described in step 6. The only R2/CDN upload allowed is the new component's own preview image and video, exactly as described in step 5b; never upload anything else.

## 1. Pick the ticket
1. JQL: `project = TNT AND sprint = 71 AND status = "To Do" ORDER BY rank ASC`. If none remain, report "Sprint 2 complete" and stop.
2. Take the first one whose slug (from its description, `Slug:` line) has no existing directory under apps/web/src/registry/components/ and no open PR (`gh pr list --state open --search <slug>`). Skip others.
3. Transition it to In Progress. Its description is the spec: user story, acceptance criteria, motion, accessibility, API sketch, preview & demo, distinct-from, definition of done. Follow it; improve on it where your judgment is better, and say so in the PR.

## 2. Set up an isolated branch
```
cd /Users/srb/Work/tentui.com && git fetch origin
git worktree add .claude/worktrees/<slug> -b feat/<slug> origin/main
cd .claude/worktrees/<slug> && pnpm install --frozen-lockfile
```
Copy env files the app needs from the main checkout if missing (packages/env/.env*, never commit them). Do all work in the worktree; never touch the main checkout's working tree.

## 3. Learn the house style
Study end to end how a recent component was added — PR #87 (share-sheet) touched: components/<slug>/<slug>.tsx, components/_registry.ts, examples/<slug>-preview.tsx, examples/<slug>-demo.tsx, examples/_registry.ts, content/components/<slug>.mdx, app/(registry)/(docs)/components/_components/component-groups.ts, lib/component-capture.ts, components/capture/<slug>-capture.tsx, app/(capture)/capture/[name]/[theme]/page.tsx, scripts/component-video-scenarios.mjs, plus generated registry files. Read 2 strong existing components (e.g. wheel-picker, hover-peek-card) for API, naming, motion and Tailwind conventions. Load the project skills emil-design-eng and apple-design (and animation-vocabulary if useful) before designing motion.

## 4. Build
- Component: typed, composable API (compound parts where natural), controlled + uncontrolled, sensible defaults, `className` passthrough, `cn()`, Tailwind v4 tokens that work in light and dark, motion/react springs, interruptible animations, `prefers-reduced-motion` fallback, full keyboard + ARIA, no layout shift, no console warnings. Small, readable, well-named code; comments only where intent isn't obvious. Only add dependencies already used in the repo unless truly needed.
- Preview (hero card) that sells the component in one glance in light and dark; Demo that exercises variants/states.
- MDX docs per apps/web/AGENTS.md checklist (keyword description, createdAt/updatedAt = today, API reference, `## FAQ` last with 4-6 Qs matching the source; "free and source-available", never "open-source").
- Register in component groups, capture config, capture component, video scenario.
- `pnpm registry:build` then `pnpm registry:validate` (commit the generated outputs; never hand-edit them).

## 5. Verify (all must pass before opening the PR)
- `pnpm check`, `pnpm check-types`, and from apps/web `pnpm exec tsx src/lib/faq.test.ts`.
- Run the dev server from the worktree (`pnpm --dir apps/web dev`, port 3001, in the background) and open http://localhost:3001/components/<slug> in a browser (built-in browser or Playwright). Check: light + dark, desktop + 390px mobile, keyboard flow, reduced motion, zero console errors. Fix everything you find. Take review screenshots (light, dark, mobile) into the worktree's `.media/screenshots/` folder (gitignored; never loose in `.media/`, because `media:publish` treats every PNG there as component media).
- Self-review the full diff like a strict reviewer (run /code-review if available) and fix real issues.

## 5b. Preview image and video (required — the component card and docs page are blank without them)
Every component needs `https://cdn.tentui.com/images/components/<slug>-{light,dark}.webp` and `https://cdn.tentui.com/videos/components/<slug>-{light,dark}.mp4`. A component shipped without them has no preview, so this step is part of done, not optional. Do it after the component is final (after the self-review fixes), with the worktree dev server still running on 3001:
1. Make sure the capture pieces exist and work: `lib/component-capture.ts` framing, `components/capture/<slug>-capture.tsx`, the entry in `app/(capture)/capture/[name]/[theme]/page.tsx`, and a scenario in `scripts/component-video-scenarios.mjs` whose comments describe the final motion. Open http://localhost:3001/capture/<slug>/light and /dark and confirm the component is centered, fully inside the 480x360 frame, and at rest.
2. Generate into a slug-only folder, so nothing else gets published:
   ```
   M=.media/publish-<slug> && mkdir -p $M
   pnpm components:export --component <slug> --output-dir $M
   pnpm components:record --component <slug> --output-dir $M/rec && cp $M/rec/<slug>-{light,dark}.mov $M/
   ```
   (`components:record` takes several minutes; run it in the background.)
3. Look at both PNGs and a few frames of each .mp4 in `$M/rec` (e.g. `ffmpeg -ss 3 -i $M/rec/<slug>-light.mp4 -frames:v 1 /tmp/f.png`). The component must be crisp, framed, and doing its signature motion. Fix the capture/scenario and regenerate if not.
4. Publish only this slug: `MEDIA_DIR=$M pnpm media:publish` (needs `wrangler login`; the folder must contain only `<slug>-{light,dark}.{png,mov}`).
5. Verify: `curl -sI` each of the four CDN URLs above returns `200`. Also confirm the component's entry in `apps/web/registry.json` has `meta.image`/`meta.video` pointing at `https://cdn.tentui.com/{images,videos}/components/<slug>?v=1`.
If wrangler is not authenticated or the upload fails, do not block the PR: leave `$M` in place, say in the PR Notes and the final report that media is generated but not published, and give the exact `MEDIA_DIR=... pnpm media:publish` command to run.

## 6. Ship
- Conventional commit(s) like `feat(web): add <slug> component`, ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- `git push -u origin feat/<slug>` then `gh pr create --base main` with title `feat(web): add <slug> component` and body: `Jira: <KEY>`, Summary (what it is, API, variants, a11y, motion), Screenshots (upload the light/dark/mobile screenshots — attach via a PR comment with gh if needed, or describe where they are), Verification (each command + result, browser checks), Preview media (the four CDN URLs and whether each returned 200, or why publishing was skipped), Notes (spec deviations). End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- Get the Cloudflare preview link. Pushing the PR triggers the `Preview` GitHub Actions workflow, which deploys the branch to its own Worker (`tent-web-pr-<N>`) and posts a `**Preview:** <url>` comment on the PR. Wait for it: `gh run list --workflow preview.yml --branch feat/<slug> --limit 1 --json databaseId` then `gh run watch <id> --exit-status`, and read the URL from that PR comment. If the workflow did not start or failed, deploy it yourself from the worktree: `pnpm --dir apps/web preview:deploy pr-<N>` (the URL is the last stdout line; needs packages/env/.env.prod). If both fail, say so in the PR and the report instead of blocking.
- Open `<preview-url>/components/<slug>` in a browser and confirm it renders with no console errors (ignore 401s from the `op.srb.codes` analytics endpoint; it rejects preview origins on purpose). Edit the PR body to add a `Preview: <preview-url>/components/<slug>` line right under the `Jira:` line (`gh pr edit <N> --body-file ...`).
- Comment on the Jira issue with the PR URL, the preview URL (`<preview-url>/components/<slug>`), and a 2-line summary. Leave it In Progress.
- Remove nothing else; leave the worktree in place for review.

If you get blocked (install fails, checks you cannot fix, ambiguous spec), do not open a half-done PR: comment the blocker on the Jira issue, transition it back to To Do, and end with a clear report. Finish every run with a short report: ticket, slug, PR URL, preview URL, preview media status (published / not published and why), checks status.