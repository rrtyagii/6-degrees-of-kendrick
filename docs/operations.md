# Deployment and Dependency Updates

## Build and Preview

Use Node.js 22.19 or newer (`.nvmrc` selects 22):

```sh
npm ci
npm test
npm run dev
```

`npm run dev` builds the site and previews it with Wrangler at
[localhost:8787](http://localhost:8787), including the headers from `public/_headers`.
The local preview is best viewed in Chrome or Firefox: the production headers upgrade
requests to HTTPS, which may break localhost in Safari (untested).

`npm run build` replaces `dist/` with the only files that get published: `index.html`,
`formScript.js`, `search.js`, `styles/output.css`, `favicon.ico`, `_headers`, and
`paths.json`. The last is generated from `src/mocks/current_*.json`, and anyone can
download it. Searching requires no Spotify or database credentials. The optional
[maintenance tools](../maintenance/README.md) have their own lockfile and dependencies;
root `npm ci` does not install their SDKs or dotenv.

## Deploy

Cloudflare serves `dist/` as Workers static assets, with no Worker script.
`wrangler.jsonc` names the Worker `6-degrees-of-kendrick` and attaches
`sixdegreesofkendrick.com` as its custom domain. The free plan allows 20,000 files
of up to 25 MiB each.

`main` is production: once the repository is connected, Cloudflare builds and
deploys each push to it.

One-time setup in the Cloudflare dashboard:

1. Under **Workers & Pages**, create an application from the GitHub repository. Name
   it `6-degrees-of-kendrick`, with build command `npm test` and deploy command
   `npx wrangler deploy`. `npm test` type-checks, builds `dist/` and runs the tests,
   so a failing commit cannot deploy.
2. Under **Settings > Builds > Previews Base**, turn off **Builds for Preview
   branches** unless you want previews.
3. To redirect `www`, add a proxied `AAAA` record `www` pointing to `100::`, then a
   Redirect Rule from `http*://www.*` to `https://${2}` with status 301 that preserves
   the query string.
4. If `http://sixdegreesofkendrick.com/` does not redirect to HTTPS, turn on
   **Always Use HTTPS**.

Also require the CI checks on `main` before merging (the check names are listed under
[Dependency Updates](#dependency-updates)).

## Build Compatibility

The build uses TypeScript 7 with Node16 module resolution and the Tailwind 4 CLI.
Node typings target Node 22. Tailwind scans only the HTML and browser script, not
the artist datasets. The browser baseline is Safari 16.4+, Chrome 111+, or Firefox
128+ because Tailwind 4 relies on modern CSS features.

## Dependency Updates

Dependabot checks npm dependencies daily and groups minor/patch updates separately
for the website and maintenance tools. Routine version updates have a seven-day
cooldown; security updates are not delayed. Major upgrades remain separate PRs.
CodeQL actions update together to avoid mixing incompatible init/analyze versions.
CI audits both lockfiles and runs the website and maintenance tests on PRs, daily,
and on demand. Maintenance CI does not use live credentials.

Optional automatic merging is disabled by default. To enable it:

1. Protect `main` with required checks `verify`, `maintenance`,
   `Analyze JavaScript and TypeScript`, and `CodeQL`.
2. Enable the repository's **Allow auto-merge** setting.
3. Set the Actions repository variable `DEPENDABOT_AUTOMERGE` to `true`.

Leave **Require branches to be up to date** off: with it on, queued updates can stall
after each merge. Two updates that pass separately could still break together, which
the daily CI run and the deploy's `npm test` catch.

The workflow runs on `pull_request`, because GitHub blocks `pull_request_target` on
public repositories by default. It runs only for Dependabot's npm branches.

Merging deploys, so enabling this ships dependency updates to production without review.

The automation accepts only verified Dependabot npm minor/patch PRs that change
package manifests or lockfiles. It verifies required CI/CodeQL checks before queuing
a native GitHub auto-merge and never checks out PR code with write permissions.
If the required checks cannot be verified, the PR stays manual. Major upgrades and
GitHub Actions changes always require review. Tests and advisory audits do not
prove a package is malware-free.
