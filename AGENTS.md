Start with the local workspace [SESSION-NOTES.md](../SESSION-NOTES.md), then read task-relevant records and preserve unfinished work. That entry and `../project-notes/` are outside this Git repository and may be absent in another checkout; if unavailable, use `TODO.md` and relevant setup docs and reverify current state. Update the same local entry after meaningful changes; keep private operational notes out of commits.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
