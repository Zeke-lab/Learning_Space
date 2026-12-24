# AI Book Studio TODO

Local resume entry: [SESSION-NOTES.md](../SESSION-NOTES.md), outside this Git repository. This file remains the implementation backlog. The entry records newer operational checks; dated verification below remains historical evidence, not a fresh test run. If the local entry is unavailable in another checkout, reverify live state before consequential work.

Last reviewed: 2026-11-23 (Asia/Bangkok).

Checked items describe implemented work or the specific verification named. They do not mean every generated book has been reviewed for accuracy or teaching quality.

## Subject-appropriate teaching and Thai fonts

- [x] Remove mandatory architecture diagrams/code from outline and chapter prompts; apply subject-appropriate teaching to initial generation and focused retries.
- [x] Explicitly guide language lessons toward original-script examples, dialogues, pronunciation, compact tables, and exercises with answers.
- [x] Pass the original topic/learning request through chapter generation and focused repair so learner level and teaching/target-language instructions survive the outline step.
- [x] Bundle licensed Noto Sans Thai for PDF text/diagram labels and the browser reader. Font support is script-specific; this does not establish coverage of every language.
- [ ] Verify release and review a real newly generated language lesson; existing chapters need deliberate regeneration to change their teaching content.

## Saved book reader

- [x] Open library titles in a private reading view with formatted chapters, contents links, unwritten chapter messages, and a separate Continue writing action.
- [x] Keep saved PDF editions accessible from the reader.
- [ ] Folder creation, renaming, and moving books: schema exists, application controls are not implemented.

## Complete-chapter repair follow-up

- [x] Finish all queued chapters in each pass even when one chapter fails; keep at most two generation requests in flight.
- [x] Recheck accepted chapters and, for signed-in books, flush the latest chapter snapshot then read it back from Supabase before declaring completion.
- [x] Retry only missing/invalid chapters (or failed explicitly requested regenerations), with backoff for up to five passes, a Stop writing control, and a 300-second request timeout.
- [x] Retain accepted Markdown when an incomplete snapshot omits a same-title chapter; never report all-complete after storage verification fails.
- [x] Add focused part-by-part expansion after full-chapter retries fail; assemble Part I–IV markers on the server and retain the full length requirement.
- [x] Pass 46 automated tests plus a real browser/Supabase repair scenario (mocked provider): preserve chapter 1, fail chapter 2 once, write chapter 3, retry only chapter 2, and verify all three stored Markdown values.
- [ ] Deploy and verify the repair UI. Persistent provider failures may leave chapters missing after the retry limit; the UI names them and allows a later resume. No zero-failure guarantee is implied.

This supersedes the older stop-on-first-failure description for Write all chapters. The legacy queue helper remains available/tested; the UI now uses the completion/repair runner.

## Navigation speed and account layout follow-up

- [x] Fix the overlapping My Books/Sign out controls using a wrapping, spaced action row.
- [x] Add public account/library loading states and prefetch the signed-in navigation links.
- [x] Configure single-region Vercel functions in Sydney (`syd1`) to match Supabase; live responses before this change showed `sin1::iad1`.
- [x] Reuse bounded PostgreSQL pools for 60 seconds and combine transaction setup statements to remove one authentication round trip; retain per-request session-version and ownership checks.
- [x] Correct the old sign-in footer to describe the deployed cloud library.
- [ ] Verify the new production region and live account layout after deployment. No precise authenticated before/after timing claim has been established.

## Cloud saving implementation — local, awaiting deployment

- [x] Connect account-owned books and chapters to the existing tables with transaction ownership context and stale-save protection.
- [x] Add My Books, reopen saved books, explicit browser-book import, and autosave for new signed-in books.
- [x] Store generated PDFs privately in the existing exports table via migration 004 (8 MiB per PDF); retrieve owned editions without public links.
- [x] Pass 39 automated tests, 22 schema checks, lint, TypeScript/production build, and 10 hosted/local HTTP/browser checks including PDF byte round-trip, account isolation, stale saves, and mobile opening. Temporary hosted profiles and their books/PDFs were removed.
- [x] Install migration 004 in hosted Supabase and verify the content role grants. PDF bytes now use database space; external object storage remains a future scaling option.
- [ ] Configure restricted `DATABASE_URL` in Vercel Production alongside `DATABASE_AUTH_URL`, deploy these source changes, and verify real Google login -> generate -> reopen -> PDF download on a second device.

This section supersedes the older statements that cloud saving is unimplemented. Local/hosted integration checks do not mean the new UI is deployed. See `db/README.md` for API contract, tests, limits and rollback guidance.

## Recovered status and next steps — 23 November 2026

Recovered from the earlier "Now I want to test it" chat, this checklist, local commits, and fresh GitHub/production checks.

- [x] Implement book outlines, parallel chapter generation, browser recovery, and formatted Markdown/PDF downloads; retain the detailed implementation and verification record below.
- [x] Provision Supabase schema and restricted connections; implement permanent profiles, signup, verification, password login, and recovery.
- [x] Connect Resend locally and observe verification/recovery test emails delivered to the owner. Sending remains restricted to the owner test recipient in the local setup.
- [x] Merge [PR #2](https://github.com/Zeke-lab/Learning_Space/pull/2). GitHub reports merged, and the production `/signup` page returns HTTP 200 on 23 November. Earlier chat reports that it was a draft and returned 404 are historical.
- [ ] Verify the production database/email configuration and complete real signup -> email verification -> login -> logout -> password recovery tests over HTTPS, plus a real Google callback test. A working signup page alone does not verify these flows.
- [ ] Configure a verified custom email sending domain and test delivery to another recipient before opening email signup to everyone.
- [ ] Complete a second-real-account/guest-recovery test and Google publishing/branding requirements.
- [ ] Implement private cloud book/chapter saving, book history/refetching, export object storage, local-book import, and ownership checks that prevent cross-user access.
- [ ] Review complete generated books for tutor quality, repeated explanations, Myanmar wording, and runnable examples against explicit technology versions.

The remaining sections retain the broader reliability, editing, export, accessibility, regression, and product-idea backlog. Prior test results below are historical evidence; they were not rerun during this documentation review. The local checkout remains on `feat/persistent-account-schema`; remote `main` is `296cfeed37ea01a23d76b0e010482a721bf2871b` at this review.

## Account work added on this branch — 20 November 2026

- [x] Map verified Google subjects to permanent UUID profiles without matching-email auto-linking; retain the existing Google browser book key after reauthentication.
- [x] Add signup, verification, resend, email/password sign-in and password-reset forms/routes.
- [x] Store salted Argon2id hashes; require email verification and prevent anonymous overwrite of pending accounts.
- [x] Bind expiring single-use links to purpose/email/credential revision, require POST, and revoke prior sessions on password reset.
- [x] Add shared authentication limits; install migration 003 with private grants in Supabase.
- [x] Prepare Resend delivery with a timeout and generic responses; keep passwords/tokens out of logs.
- [x] Pass 38 unit/lifecycle tests, 22 schema checks, lint, production build, 11 legacy HTTP checks and 8 hosted account HTTP checks; remove temporary hosted test accounts.
- [x] Connect a sending-only Resend key locally, restrict the shared sender to the owner test recipient, and observe Delivered status for real verification/recovery emails. Verify/reset the temporary account and remove it afterward. Revoke/replace the initial unused key before sending.
- [ ] Configure a verified custom sending domain to email other users. The Vercel `vercel.app` address is a shared website domain, not an owned email domain. Confirm inbox/spam placement with recipients.
- [x] Merge the account changes through PR #2 and confirm the production signup page is available (HTTP 200 on 23 November).
- [ ] Verify restricted database/email secrets in production and retest complete account flows, real Google callback, and HTTPS behavior.

The older production behavior and milestone checks below are retained for context. The production signup page is now available; complete production account/email behavior still needs verification.

## Current product

`Topic -> Book outline -> Up to two concurrent chapters -> Ordered Markdown manuscript -> Markdown/PDF download`

The app generates a curriculum first, then writes chapters independently. The manuscript follows outline order even when chapter requests finish out of order. Google sign-in was verified for the registered test owner; books recover from account-scoped browser localStorage. Supabase is provisioned and persistent account storage is implemented when `DATABASE_AUTH_URL` is configured. Production account/database behavior still needs verification; cloud book storage and history are not implemented.

## Completed implementation

### Foundation and deployment

- [x] Add a plain-language application guide with five workflow/data diagrams and a reproducible local PDF export (`APPLICATION_GUIDE.md`); keep live and planned features clearly identified.

- [x] Next.js App Router, TypeScript, React, Tailwind CSS, and Node.js 22 deployment configuration.
- [x] Server-side Gemini REST calls in `lib/gemini-rest.ts`; API credentials are read from server environment variables.
- [x] Deploy the app as a Next.js server on Vercel, with dynamic outline, chapter, and PDF routes.
- [x] Replace the obsolete GitHub Pages deployment workflow with validation checks; retain the Next.js build workflow.
- [x] Run lint, automated tests, TypeScript checks, and production build in GitHub Actions.

### Outline and chapter generation

- [x] Accept a topic of up to 10,000 characters and show a character count.
- [x] Generate a title, subtitle, estimated page count, and structured chapter outline.
- [x] Validate outline and chapter data with Zod.
- [x] Generate or regenerate individual chapters without discarding the outline or other completed chapters.
- [x] Add tutor-style, language-matching, non-repetition, and version-awareness instructions to the generation prompts.
- [x] Request chapter goals, prerequisites, examples, four Parts I-IV, recap, and next-chapter context.
- [x] Reject chapter responses with a mismatched title/number, insufficient Markdown length, or missing required Part headings.
- [x] Retry malformed or incomplete chapter content up to three content attempts.
- [x] Set an output-token limit and detect output-token truncation.
- [x] Add bounded retries for retryable Gemini HTTP responses and configured fallback models.
- [x] Request Mermaid diagrams and standard Markdown comparison tables in newly generated chapters.

Prompt instructions are implemented; factual accuracy, non-repetition, current-version examples, and tutor quality still need human evaluation. The request does not include the full text of previously generated chapters.

### Workspace, concurrency, and recovery

- [x] Display chapter goals, estimates, generated counts, and an assembled manuscript.
- [x] Add `Write all chapters` with at most two requests active at a time.
- [x] Show each active chapter and retain independent per-chapter errors/retry actions.
- [x] Count finished requests during a batch and keep completed chapter content in outline order.
- [x] Stop starting new chapters after a failure, wait for requests already in flight, and retain successful results.
- [x] Resume missing chapters with `Write all chapters`; regenerate all when every chapter already exists.
- [x] Guard duplicate generation and block outline replacement or clearing while chapter generation is running.
- [x] Save and restore the outline and chapters through the `ai-book-studio-session` localStorage entry.
- [x] Add a clear-book action. A confirmation dialog is not implemented.
- [x] Download the assembled Markdown with a UTF-8 BOM for Myanmar text compatibility.

The two-request limit is per running browser batch, not a server-wide or per-account rate limit.

### PDF publishing

- [x] Download server-generated A4 PDFs through Puppeteer/Chromium.
- [x] Embed Noto Sans Myanmar and Noto Sans Mono fonts.
- [x] Render Markdown tables, headings, emphasis, lists, blockquotes, and code blocks.
- [x] Preserve code indentation, underscores, and multi-line blocks.
- [x] Render fenced Mermaid flowcharts and sequence diagrams as graphics.
- [x] Preserve fenced ASCII diagrams and recover recognizable unfenced ASCII boxes.
- [x] Keep diagram headings and figures together, scaling diagrams to the printable area.
- [x] Repeat table headers on continued pages and avoid splitting ordinary table rows.
- [x] Preserve invalid Mermaid source with a visible fallback label.
- [x] Block external network requests during PDF rendering and escape manuscript HTML.
- [x] Support Chrome/Edge on Windows and bundled Chromium on Linux/Vercel.
- [x] Trace Chromium assets, the Mermaid browser bundle, and embedded fonts for deployment.

## Verification completed

- [x] `npm test`: 24 tests passed (8 Markdown renderer, 4 concurrency/queue, 6 auth-policy, and 6 database-configuration cases).
- [x] `npm run test:db`: 22 isolated PostgreSQL checks passed, including forward UUID migration with existing books and isolation of private authentication records.
- [x] Queue tests cover two concurrent requests, slot refill, stopping queued work after a failure, draining in-flight work, rejection handling, and empty/single-item queues.
- [x] `npm run lint` and `npm run build` passed; the build includes TypeScript checking.
- [x] GitHub build and validation checks passed for the published implementation commits below.
- [x] Local browser test: click `Write all chapters`, observe both chapters writing at once, then verify two completed Burmese JavaScript chapters and manuscript order.
- [x] Live deployed outline/chapter requests generated Burmese MCP content in earlier endpoint checks.
- [x] Live invalid chapter request returned HTTP 400.
- [x] Live PDF smoke checks: valid PDF responses for a four-page mixed-format sample and a five-page pagination fixture.
- [x] Inspect table/diagram PDF previews; extract text to verify all 65 stress-table rows, repeated headers, fallback content, and the final document marker.
- [x] Verify the deployed app contains the new parallel-generation UI after release.

The two-chapter end-to-end browser generation test ran against the local production build. Live release verification for the concurrency change checked deployment status, CI, and shipped client code; it did not repeat that entire browser generation test on Vercel.

## Published implementation milestones

- `9e97468` (2026-11-15): chapter validation/retries, tutor-focused prompts, session recovery, generation controls, and Windows PDF support.
- `563524f` (2026-11-16): formatted Markdown tables, Mermaid/ASCII PDF rendering, pagination fixes, embedded monospace font, and rendering tests.
- `15d6a7b` (2026-11-16): two concurrent chapter requests, independent progress, failure draining, duplicate-action guards, and queue tests.

Live app: https://learning-space-delta.vercel.app/

## Remaining work

### 1. Accounts, private storage, and book history

- [x] Choose Google sign-in using OpenID Connect on OAuth 2.0; request only `openid email profile`.
- [x] Implement and deploy Google sign-in/sign-out, encrypted sessions, a protected account page/API, and account-scoped browser workspaces through PR #1 (`e6290c7`).
- [x] Test identity/redirect/configuration rules and guest/user storage separation locally; test protected routes, encrypted app sessions, tampered/expired cookies, session updates, and CSRF-protected sign-out over HTTP using synthetic test sessions.
- [ ] Complete second-real-account switching and guest-book recovery checks; synthetic sessions cover distinct account keys but do not replace this browser test.
- [x] Create dedicated Google Cloud project/client and register exact localhost/production callbacks; verify real Google sign-in, profile/reload persistence, and sign-out/protected-page denial locally and on the deployed domain.
- [x] Save Google credentials and distinct local/production session secrets privately; merge to main, deploy, and verify main CI success.
- [ ] Complete Google publishing/branding requirements and verify access beyond the registered owner before public launch (currently External/Testing).
- [x] Implement Google and email/password signup with verification/recovery, merged through PR #2; owner-only email delivery was tested locally. Complete production verification remains pending above.
- [x] Persist Google-authenticated and newly registered profiles with UUIDs when `DATABASE_AUTH_URL` is configured.
- [x] Store only secure password hashes; never store or log plaintext passwords.
- [x] Choose PostgreSQL and locate the owner's Supabase Free Learning space project in Sydney (`wgzfhrtibckrikcppmlq`).
- [ ] Choose/provision private object storage for saved PDF/export files.
- [x] Design a PostgreSQL schema for profiles, folders, books, chapters, generation attempts, and private export metadata; add executable migration and isolated ownership/constraint checks in `db/`. Hosted schema/connection work is recorded in steps 2a/2b; book APIs remain pending.
- [x] Step 1: add a forward migration to permanent UUID account IDs, separate Google identity mapping, and private optional password/verification/reset tables; verify populated-data migration and ownership isolation with 22 database checks. Registration endpoints and hosted connections were subsequently implemented as recorded above.
- [x] Step 2a: apply migrations 001/002 to the owner's empty Supabase project; verify nine tables, forced RLS on six content tables, and denied schema access for anon/authenticated API roles.
- [x] Step 2b: privately configure the existing database password, provision restricted content/authentication roles, and pass both hosted connection checks over certificate-verified TLS. Bundle the official Supabase CA certificate; no administrator credentials are deployed.
- [x] Connect verified Google identities to persistent UUID profiles when `DATABASE_AUTH_URL` is configured.
- [ ] Implement transaction-scoped, ownership-checked book/chapter APIs before moving browser data into cloud storage.
- [ ] Associate every saved book/file with an authenticated owner and enforce ownership on every read/write/download.
- [ ] Add book history and fetch a user's saved books/files back into the UI.
- [ ] Decide how to import existing localStorage books into an account without losing local content.
- [ ] Test that user A cannot list or download user B's books, including direct file URLs.

Supabase now holds the hosted schema, and the account implementation creates or finds durable UUID profiles when the authentication database connection is configured. Production account persistence still needs verification. Book content remains in browser localStorage: it belongs to the browser profile and website origin and does not provide server-enforced per-user ownership or multi-device sync. Generated PDFs are downloaded rather than stored in a durable backend. Password-based registration stores a password hash, not the password itself.

### 2. Reliability and production readiness

- [ ] Add server-side rate limits, quotas, and cost controls; the client queue alone cannot enforce these.
- [ ] Distinguish configuration, authentication, quota, network, timeout, and provider errors in safe user-facing messages. The generic Gemini-key error still needs improvement.
- [ ] Add request IDs and structured diagnostics without logging credentials.
- [ ] Add request cancellation/timeouts and a cancel-generation UI.
- [ ] Handle localStorage quota/unavailable-storage failures without interrupting generation.
- [ ] Validate restored session data and test refresh recovery, corrupted storage, and origin/device limitations.
- [ ] Add a confirmation before clearing a book.
- [ ] Review dependency audit findings and plan compatible security upgrades.
- [ ] Add user counts/usage analytics with a defined privacy and retention policy.

### 3. Learning quality and version accuracy

- [ ] Review a full multi-chapter n8n book for repeated explanations, clear cross-chapter references, and reproducible learner steps.
- [ ] Run generated React/n8n examples against explicitly chosen versions; prompt guidance alone is not verification.
- [ ] Add source grounding/citations and a way to verify claims against current official documentation.
- [ ] Evaluate a shared curriculum/concept summary to reduce duplication while preserving parallel generation.
- [ ] Review Myanmar terminology, mixed-language artifacts, unclear analogies, and sentence quality across several books.
- [ ] Compare estimated page counts against actual content depth and exported PDF length.

### 4. Editing and publishing

- [ ] Add rendered Markdown preview and chapter editing before final assembly.
- [ ] Verify/fix table-of-contents links and exported heading anchors.
- [ ] Add code syntax highlighting, optional cover/metadata, and chapter page-break controls.
- [ ] Add EPUB export.
- [ ] Evaluate readability of very large diagrams that must shrink to fit one page.
- [ ] Extend rendering coverage to more diagram types, malformed tables, unusually long cells, and additional PDF viewers.

### 5. Additional regression coverage

- [ ] Add schema boundary tests and repeatable endpoint tests for invalid/malformed request bodies.
- [ ] Add controlled provider-failure tests for rate limits, network failures, token truncation, and incomplete AI content.
- [ ] Test manual regeneration failure, retry/resume after a partial batch, and storage persistence in the browser.
- [ ] Test keyboard navigation, accessible status announcements, reduced-motion behavior, and desktop/mobile layouts.
- [ ] Audit client bundles, responses, logs, and exported artifacts for accidental credential exposure.

## Product ideas to explore separately

These preserve the learner's notes; they are not completed features or a committed implementation sequence.

- [ ] Pre-discussion chat to refine a teaching idea or existing curriculum through clarifying questions, then produce a final book-generation prompt.
- [ ] PDF upload in that discussion flow for brainstorming and requirements gathering.
- [ ] An agent workflow driven by Markdown instructions for tutor-style book production.
- [ ] Optional connections to a user's other AI services/webhooks after authentication and secure credential storage are designed.
- [ ] Portfolio preparation, learner progress, quizzes, spaced repetition, collaboration, and personalized difficulty.

Original learner feedback and its review checklist remain in [priority prompt for coding.md](<priority prompt for coding.md>).
