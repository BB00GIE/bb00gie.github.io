# Portfolio Backend Migration Plan

## Goal

Replace the portfolio's Supabase database, authentication, Storage, and Gemini proxy with a Cloudflare-based setup that does not pause for inactivity and is expected to stay within free-tier limits at portfolio scale. Keep the existing browser-based authoring workflow where practical, and do not cut over until the replacement is verified.

This plan is not an assertion that Cloudflare will remain free indefinitely. Free-tier quotas and provider terms can change; over-limit behavior must be checked before launch.

## Current Supabase Responsibilities

| Current capability | Usage in this repository | Migration target |
| --- | --- | --- |
| Public portfolio data | `work_experience`, `resume_profile` | D1 tables with public read endpoints |
| Project update feed | `project_updates` | D1 table with public reads and author-only writes |
| Author allowlist | `allowed_authors` | Server-side GitHub username allowlist in Worker configuration or D1 |
| GitHub sign-in | Supabase Auth OAuth in `experience.js` and `blog.js` | GitHub OAuth handled by a Worker; validate identity on every write request |
| Project-update images | Supabase Storage bucket `project-updates` | R2 bucket, or repository-hosted assets if uploads are no longer needed |
| Gemini API proxy | Supabase Edge Function `gemini-proxy` | Worker endpoint with `GEMINI_API_KEY` stored as a Cloudflare secret |
| Static portfolio hosting | GitHub Pages | Prefer Cloudflare Pages for same-origin API routes, subject to URL decision |

## Recommended Target

- Cloudflare Pages serves the static portfolio from this repository.
- Pages Functions or a Worker expose the required API routes and use D1 for structured data.
- GitHub OAuth is completed server-side. The API issues a short-lived, secure session and authorizes writes against the configured GitHub username. The browser never receives a GitHub client secret or database credential.
- R2 stores uploaded project-update images. If keeping browser image uploads is not important, store images in the repository instead and omit R2 from the first migration.
- A Worker endpoint proxies Gemini requests and reads `GEMINI_API_KEY` from a Worker secret.

### URL and Authentication Decision Gate

The current public URL is `bb00gie.github.io`, which is owned by GitHub and cannot be configured as a Cloudflare custom domain. A same-origin Pages Functions setup would therefore use a Cloudflare Pages URL unless a separately owned domain is available.

Before implementation, choose one:

1. Move the public site to a Cloudflare Pages URL and use same-origin API routes. This is the recommended route for simpler OAuth and session handling, but changes the public URL.
2. Keep GitHub Pages and use a separate Worker API origin. This preserves the current URL but requires careful cross-origin OAuth/session design and browser CORS configuration.
3. Use a domain you own for Cloudflare Pages and the API. This offers the cleanest long-term URL and same-site session setup, but the domain has its own renewal cost.

Do not begin the production OAuth cutover until this choice is made.

## Cost Expectations

Expected Cloudflare service cost is **$0/month** while usage remains within the current free allowances. At the time this plan was written, the published allowances include 100,000 Worker requests per day, D1 limits of 5 million rows read and 100,000 rows written per day with 5 GB storage, and R2 allowances of 10 GB-month storage, 1 million Class A operations, and 10 million Class B operations per month. Free-plan limits can make requests fail when exceeded; review current pricing before deployment.

Gemini API charges, if any, remain billed by Google. A separately purchased domain is not included in the estimate. Avoid enabling a paid Workers plan unless the free limits prove insufficient and the owner approves the recurring cost.

## Migration Phases

### 1. Confirm prerequisites and capture a baseline

- Confirm the Cloudflare account can create Pages, Workers/Functions, D1, and (if retained) R2 resources.
- Choose the production URL/authentication option above.
- Confirm access to the active Supabase project and identify the current schema version.
- Record the current live behavior for public resume data, project updates, author sign-in, create/edit/delete, image upload/delete, and Gemini actions.
- Take a restorable export of `resume_profile`, `work_experience`, `project_updates`, and the `project-updates` Storage objects. Do not put database passwords, OAuth secrets, or API keys in the repository or this plan.
- Preserve the current Supabase project and its data throughout the migration.

### 2. Build the Cloudflare backend in parallel

- Create D1 schema and migrations for resume profile, work experience, and project updates. Preserve dates, arrays, sort order, optional body/image fields, and existing constraints.
- Implement public read routes and authenticated write routes for the operations currently used by `experience.js` and `blog.js`.
- Implement GitHub OAuth using server-side secrets, state/CSRF validation, secure session cookies, and server-side authorization for the `BB00GIE` account. Never trust a client-side allowlist check alone.
- Add image upload, public serving, and delete handling through R2 only if browser uploads are retained. Enforce the existing 5 MB limit and validate content type and path ownership.
- Port the Gemini proxy. Keep the Gemini key in Worker secrets, require an authenticated allowed author, validate request size/model/output limits, and return useful errors without logging secrets or resume contents.
- Add a local development configuration with placeholders only; keep real values in Cloudflare's secret store.

### 3. Import and test data

- Import the Supabase export into a non-production D1 database first.
- Copy image objects to R2 if using it, then update imported image URLs.
- Compare table counts and representative records, including null values, date ordering, arrays, image URLs, and project/repository matching.
- Test create, edit, and delete against staging only. Verify unauthorized GitHub accounts cannot mutate records or upload/delete images.

### 4. Switch the frontend behind a reversible boundary

- Add a small frontend API module and replace direct Supabase SDK usage in `experience.js`, `blog.js`, and `resume.js` with the new API.
- Keep resume preview behavior and the existing static fallback content working if the API is unavailable.
- Update OAuth callback URLs and allowed origins for the selected production URL.
- Remove Supabase keys from frontend configuration only after the replacement is deployed and tested. Never replace them with a service-role key in browser code.
- Deploy the frontend and API to a staging URL and run the acceptance checklist below.

### 5. Production cutover

- Take a final Supabase export and note the cutover timestamp.
- Import any changes since the staging snapshot; pause Supabase writes briefly during the final copy to prevent lost updates.
- Deploy the verified Cloudflare version and switch the public URL or DNS according to the chosen option.
- Keep Supabase available and unchanged for rollback. Do not delete the project or Storage bucket during cutover.
- Monitor browser errors, Worker errors, OAuth callbacks, D1 usage, R2 operations, and Gemini proxy responses.

### 6. Retire Supabase after a stability period

- After at least two weeks of successful production use and owner confirmation, export one final backup and remove Supabase-specific frontend configuration and the keep-alive workflow.
- Only then pause or delete the Supabase project. Confirm that no production page, script, or Edge Function still calls it.

## Acceptance Checklist

- Public experience and resume pages show the same approved content and ordering as before.
- Public project pages load updates, images, and empty states without requiring sign-in.
- The authorized GitHub account can sign in and create, edit, and delete experience records and project updates.
- A non-author can read public content but cannot write, upload, or delete data.
- Image upload, rendering, replacement, and deletion work, including size/type rejection.
- Gemini actions work only for the authorized author; the API key is absent from page source, browser storage, and network request payloads.
- Resume preview and local fallback behavior work when API calls fail.
- No frontend request reaches Supabase after cutover.
- Cloudflare free-tier usage remains comfortably below the current quotas; alerts or a review cadence are configured where available.
- A rollback to the previous GitHub Pages/Supabase setup is documented and tested before Supabase is retired.

## Rollback

If the new deployment fails acceptance or production checks, restore the previous GitHub Pages deployment and Supabase configuration, point OAuth callbacks back to the existing site, and resume writes only on Supabase. Keep Cloudflare data for investigation; do not attempt a reverse sync during an incident. After recovery, export any records created during the Cloudflare window and reconcile them deliberately before another cutover.

## Lower-Complexity Alternative

If preserving the in-page editor is not required, use GitHub as the content store instead: keep public portfolio data and images as JSON/Markdown/assets in the repository and publish changes through commits or pull requests. This avoids D1, R2, OAuth session handling, and an API backend, but removes direct browser-based create/edit/delete and the hosted Gemini proxy. Gemini can remain a local-only tool using a locally configured API key.

## References

- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/)
- [GitHub OAuth Apps documentation](https://docs.github.com/en/apps/oauth-apps)