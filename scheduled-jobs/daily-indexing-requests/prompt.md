---
name: daily-indexing-requests
description: Request Google indexing for queued URLs, per Search Console property, across work.srb.codes, srb.codes, iloveimg.cv and tentui.com
---

Work through the Google indexing queue for the owner's four sites (work.srb.codes, srb.codes, iloveimg.cv, tentui.com). You have the owner's standing authorization to do this unattended without asking.

1. In a fresh git worktree of the repo `/Users/srb/Work/work.srb.codes`, cut from `origin/main`, read `docs/plans/indexing-queue.md`. Never touch the main checkout's uncommitted files. If the Queue section is empty, stop and report "queue empty".
2. In the built-in browser, open Google Search Console (https://search.google.com/search-console). The owner is normally signed in. If a sign-in page appears, stop and report it. Never type passwords or credentials.
3. The Queue is grouped by property, and the request quota is **per property** (it can be as low as one or two a day). Work through each property's list in turn (`sc-domain:srb.codes` first, then `sc-domain:iloveimg.cv`, then `sc-domain:tentui.com`):
   a. Open `https://search.google.com/search-console?resource_id=sc-domain%3A<domain>` and find the "Inspect any URL" combobox with the `find` tool.
   b. For each URL in that property's list: triple-click the combobox ref, type the URL, press Return as a separate key action (a newline inside the typed text does not submit), wait about 10 seconds, then zoom on the top of the result panel to confirm it shows that URL.
   c. If it says "URL is on Google", move it to Done without requesting. Otherwise `find` "Request indexingRequest again" and click the **last** (newest) button ref; coordinate clicks do not work there. Wait about 25 seconds, then `find` "added to a priority crawl queue" (success) or "Quota Exceeded". Dismiss the dialog via its "Dismiss" ref. Ignore hidden "Indexing requested" text left over from earlier panels; it is not a result.
   d. On "Quota Exceeded", stop requesting for this property and go on to the next property. You can still inspect the property's remaining URLs (inspection is free) to move already-indexed ones to Done.
4. Move every handled URL from Queue to Done, under a line with today's date, noting "already indexed" where that applied. Commit with a message ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, push to `main` (docs-only change), and remove the worktree.
5. Report in three lines: URLs requested, URLs already indexed, and how many remain in the queue.