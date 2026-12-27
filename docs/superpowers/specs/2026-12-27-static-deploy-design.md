# Static site on Cloudflare, with artist links

Date: 2026-12-27. Status: awaiting approval.

## Intent

Put Six Degrees of Kendrick online at sixdegreesofkendrick.com, free to host, with a
link for every result so people can send one to a friend. Deploy first; grow the
artist data afterwards.

## Goals

- The site runs on Cloudflare with no server code and no monthly fee.
- Search, autocomplete, random and Spotify players behave as they do today.
- `/?artist=Drake` opens Drake's result.
- Pushing to `main` deploys.

## Non-goals

- Collecting more artists, or changing `maintenance/`.
- Share buttons, an About page, or a new look.
- A separate link preview for each artist (see Limits).

## Anti-goals

- Results that differ from today's shortest paths.
- Publishing anything beyond the page, script, styles, icon, headers and path data.
- Weaker security headers than the Express app sends now.

## Approaches

| Approach | Cost | Trade-off |
|---|---|---|
| Keep Express on Render | Free with sleep, or $7/month | Least code change; needs a proxy rate-limit fix |
| Express in Cloudflare Containers | From $5/month | All in Cloudflare; adds a container to maintain |
| **Static on Cloudflare (chosen)** | Free | Rework of the server part; path data is public |

Chosen because every path ends at Kendrick, so all of them can be calculated at
build time.

## How it works

**Build.** `npm run build` reads `src/mocks/current_*.json`, uses the existing graph
code (`src/lib/graph.ts`) to find each connected artist's parent and linking track,
and writes a `dist/` folder: the page, browser script, CSS, favicon, `_headers` and
one path data file. In a test on an earlier local copy the path data was 0.31 MB,
0.13 MB compressed.

**Browser.** The page downloads the path data once and does search, autocomplete and
random itself. Matching ignores case and surrounding spaces. Autocomplete starts at
two characters and shows up to ten names. A loading or download failure shows a
message instead of a dead search box.

**One change in behaviour.** Autocomplete suggests only artists connected to
Kendrick. Today it also suggests unconnected ones, which then show an error.

**Artist links.** Searching or picking random puts `?artist=<name>` in the address
bar, using the stored capitalisation. Opening such a link shows the result, and the
back and forward buttons work. An unknown name shows the current "not found or not
connected" message.

**Hosting.** A Cloudflare Workers static-assets project (`wrangler.jsonc`) with
`sixdegreesofkendrick.com` as its custom domain. Cloudflare builds from the GitHub
repo with Node 22. `www` redirects to the bare domain.

**Security.** `_headers` carries over the content security policy (including Spotify
frames), HSTS and the other headers Helmet sets today.

**Removed.** `server.ts`, `src/app.ts`, Express, Helmet, the rate limiter and the
HTTP API tests.

**Tests.** Keep the graph, dependency-boundary and player-rendering tests. Add tests
that browser results match the graph's, that artist links work, and that `dist/`
holds only the intended files. Update `README.md` and `docs/operations.md`.

## Constraints

- Free plan: 20,000 files and 25 MiB per file.
- `main` is production. Work happens on a branch and reaches it through a pull request.

## Steps only you can do

- Authorise Cloudflare to read the GitHub repo.
- Approve the pull request merge, which is what puts the site live.

## Check after deploying

Search, random, an artist link and a Spotify player work on the live domain;
`www` redirects; security headers are present; the path data arrives compressed.

## Limits

- Anyone can download the path data.
- A shared link's preview card is the same for every artist. Per-artist previews
  would need one page per artist, about 3,900 files, which fits the free plan.
- A much larger dataset would need the path data split into smaller files.

## Calls I made, change any of them

- The favicon you changed but haven't committed ships with this.
- The three untracked files in `src/mocks` are left alone.
- Left to the builder: the path data format, file layout, local preview command and
  Wrangler version.
