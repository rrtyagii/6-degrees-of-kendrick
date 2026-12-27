# Static Site With Artist Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve Six Degrees of Kendrick as a static site on sixdegreesofkendrick.com, with `/?artist=Drake` links.

**Architecture:** The build turns the graph into one `paths.json` (each connected artist's parent and linking track) and copies the site into `dist/`. The browser does search, autocomplete and random from that file. Cloudflare serves `dist/` as Workers static assets, with no Worker script.

**Tech Stack:** TypeScript 7, Node 22, plain browser JavaScript, Tailwind 4, Wrangler 4, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-27-static-deploy-design.md`

## Global Constraints

- No server code on Cloudflare: `wrangler.jsonc` has no `main`.
- Shortest paths must match today's. Autocomplete suggests only connected artists, from two characters, at most ten.
- `dist/` holds exactly: `index.html`, `formScript.js`, `search.js`, `styles/output.css`, `favicon.ico`, `_headers`, `paths.json`.
- Free plan: at most 20,000 files, 25 MiB per file.
- Node `>=22.19.0` (Wrangler's floor).
- Do not touch `maintenance/`, `src/mocks/`, or the three untracked files there. Stage files by name; never `git add -A`.
- Work on branch `static-site`. Ask before pushing. `main` is production.
- Commit messages end with the session's attribution line.

## Review Focus

1. Names with `&`, `+`, `$`, quotes or non-Latin letters: a link opens the same artist.
2. Different capitalisation or stray spaces: exact name wins, otherwise the same artist as today.
3. `constructor`, `__proto__` or over 100 characters: "not found", no crash.
4. Data slow or failing, including when a link is opened: controls stay disabled, then a result or a message.
5. Back to the home address: the result and its Spotify players are removed.

---

### Task 1: Path data and browser search

**Files:**
- Create: `src/lib/path-data.ts`, `src/search.js`, `test/search.test.ts`
- Modify: `src/lib/graph.ts` (add one public method)

**Interfaces:**
- Consumes: `deserialize(): Promise<Graph>`, `Graph.breadthFirstTraversal(name)`
- Produces:
  - `Graph.parentLinks(): ReadonlyMap<string, { previous: string; track: TrackInfo }>` (every connected artist except Kendrick)
  - `buildPathData(graph: Graph): PathData`
  ```ts
  export type PathData = {
      artists: Array<[name: string, parent: number, track: number]>; // sorted by name.localeCompare; Kendrick has -1, -1
      tracks: Array<[name: string, spotifyId: string]>;
      aliases: Record<string, number>; // trimmed lowercase name -> index, only where connected names collide
  };
  ```
  - Global `createSearch(data)` in `src/search.js`, returning:
    - `find(name: string): { artist: string; degree: number; path: Array<{ artist: string; track: { name: string; spotifyId: string } }> } | null`
    - `autocomplete(term: string): string[]`
    - `random(rng = Math.random): string | undefined` (never Kendrick)

`aliases` takes the first connected name in `graph.nodes` order, which is what `findNode` does today. `find` tries the exact trimmed name, then `aliases` (with `Object.hasOwn`), then the first case-insensitive match.

- [ ] **Step 1: Branch, refresh dependencies, confirm the baseline**

Run: `git switch -c static-site && npm ci && npm test`
Expected: all tests pass. (`node_modules` predates the last pull.)

- [ ] **Step 2: Commit the design, plan and favicon**

```bash
git add docs/superpowers public/favicon.ico
git commit -m "docs: design and plan for static site; update favicon"
```

- [ ] **Step 3: Write the failing tests** in `test/search.test.ts`

```ts
const track = { id: "t", name: "Song", spotifyId: "1234567890123456789012" };
// Results cross a vm boundary: compare JSON round-trips.
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
const load = (graph: Graph) => {
    const context = vm.createContext({});
    vm.runInContext(readFileSync(path.resolve("src/search.js"), "utf8"), context);
    return (context as any).createSearch(plain(buildPathData(graph)));
};

test("browser results match the graph for every artist", async () => {
    const graph = await deserialize();
    const search = load(graph);
    for (const name of graph.nodes.keys()) {
        const expected = graph.breadthFirstTraversal(name);
        const actual = plain(search.find(name));
        if (!expected) { assert.notEqual(actual?.artist, name, name); continue; }
        assert.equal(actual.degree, expected.degree, name);
        assert.deepEqual(actual.path, expected.path.map(({ artist, track }) =>
            ({ artist, track: { name: track.name, spotifyId: track.spotifyId } })), name);
    }
});

test("exact capitalisation wins and other spellings match today's choice", () => {
    const graph = new Graph();
    graph.addEdge("Kendrick Lamar", "Sykes", track);
    graph.addEdge("Kendrick Lamar", "SYKES", track);
    const search = load(graph);
    assert.equal(search.find("SYKES").artist, "SYKES");
    assert.equal(search.find(" Sykes ").artist, "Sykes");
    assert.equal(search.find("sykes").artist, "Sykes");
});

test("odd input is not found", () => {
    const graph = new Graph();
    graph.addEdge("Kendrick Lamar", "Drake", track);
    const search = load(graph);
    for (const name of ["", "constructor", "__proto__", "a".repeat(101)]) assert.equal(search.find(name), null);
});

test("suggestions and random cover only connected artists", () => {
    const graph = new Graph();
    graph.addEdge("Kendrick Lamar", "Connected", track);
    graph.addEdge("Lonely Connected", "Other", track);
    const search = load(graph);
    assert.deepEqual(plain(search.autocomplete("connected")), ["Connected"]);
    assert.deepEqual(plain(search.autocomplete("c")), []);
    for (const roll of [0, 0.5, 0.999]) assert.equal(search.random(() => roll), "Connected");
});

test("returns at most ten suggestions", async () => {
    assert.equal(load(await deserialize()).autocomplete("an").length, 10);
});
```

- [ ] **Step 4: Run to verify failure**

Run: `npm test`
Expected: FAIL, cannot find module `../src/lib/path-data`.

- [ ] **Step 5: Implement** `parentLinks()`, `buildPathData` and `createSearch`

`search.js` is a plain script (no modules, like `formScript.js`); build its lookup maps once inside `createSearch`.

- [ ] **Step 6: Run to verify pass**

Run: `npm test`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/lib/graph.ts src/lib/path-data.ts src/search.js test/search.test.ts
git commit -m "feat: precompute paths and search them in the browser"
```

### Task 2: Build `dist/` with security headers

**Files:**
- Create: `src/build-site.ts`, `public/_headers`, `test/build-site.test.ts`
- Modify: `package.json` (`build` script), `.gitignore` (add `/dist`)

**Interfaces:**
- Consumes: `buildPathData`, `deserialize`
- Produces: `buildSite(outDir: string): Promise<void>`. It empties `outDir`, then writes the seven files. Run directly, it builds `dist`.

`build` becomes `node scripts/clean-build.cjs && npm run css && tsc && node build/src/build-site.js`.

`public/_headers` is exactly (these are today's production headers):

```
/*
  Content-Security-Policy: default-src 'self';base-uri 'self';font-src 'self' https: data:;form-action 'self';frame-ancestors 'self';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';style-src 'self';upgrade-insecure-requests;frame-src 'self' https://open.spotify.com
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  Origin-Agent-Cluster: ?1
  Referrer-Policy: no-referrer
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-DNS-Prefetch-Control: off
  X-Download-Options: noopen
  X-Frame-Options: SAMEORIGIN
  X-Permitted-Cross-Domain-Policies: none
  X-XSS-Protection: 0
```

- [ ] **Step 1: Write the failing test** `publishes only the site files and removes stale ones`

```ts
const out = await mkdtemp(path.join(tmpdir(), "site-"));
await writeFile(path.join(out, "stale.txt"), "old");
await buildSite(out);
const files = (await readdir(out, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => path.relative(out, path.join(entry.parentPath, entry.name))).sort();
assert.deepEqual(files, ["_headers", "favicon.ico", "formScript.js", "index.html",
    "paths.json", "search.js", "styles/output.css"]);
const data = JSON.parse(await readFile(path.join(out, "paths.json"), "utf8"));
assert.ok(data.artists.length > 3000);
const headers = await readFile(path.join(out, "_headers"), "utf8");
assert.match(headers, /script-src 'self';/);
assert.match(headers, /frame-src 'self' https:\/\/open\.spotify\.com/);
assert.match(headers, /Strict-Transport-Security: max-age=31536000; includeSubDomains/);
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, cannot find module `../src/build-site`.
- [ ] **Step 3: Implement** `buildSite`, the headers file and the script change.
- [ ] **Step 4:** Run `npm test`. Expected: PASS
- [ ] **Step 5: Commit**

```bash
git add src/build-site.ts public/_headers test/build-site.test.ts package.json .gitignore
git commit -m "feat: build the static site into dist"
```

### Task 3: Browser search and artist links

**Files:**
- Create: `test/helpers/page.ts`, `test/site-links.test.ts`
- Modify: `src/formScript.js`, `src/index.html`, `test/browser-render.test.ts`

**Interfaces:**
- Consumes: `createSearch(data)` from Task 1; `paths.json`
- Produces: `loadPage({ url?: string; fetch?: () => Promise<{ ok: boolean; json(): Promise<unknown> }> })`, which runs `search.js` then `formScript.js` in a `vm` with a fake DOM and returns `{ element(id), address(), entries(), submit(name), random(), back(), settled() }`. `address()` is the current query string (`''` at home); `entries()` is the number of history entries.

Behaviour:
- Fetch `paths.json` once. Search and random buttons are disabled until it loads; submitting before then does nothing.
- Load failure (rejected, not OK, or bad JSON): `Unable to load artist data. Please reload the page.`
- Not found: `Artist not found or is not connected to Kendrick Lamar`
- A successful search or random does `pushState` to `'?' + new URLSearchParams({ artist })` with the stored name, unless already there.
- Opening a link renders it and `replaceState`s the stored name. An unknown name keeps the address.
- A failed typed search does `pushState` to `/`.
- `popstate` renders from the address; no `artist` clears the result, players, input and error.
- Keep `displayDegreeOfSeparation(data, artistName)`, the suggestion list and keyboard handling as they are.

`index.html`: load `search.js` before `formScript.js` (both `defer`), and change the form to `action="/" method="get"`.

Move the fake `Element` and `document` from `browser-render.test.ts` into `test/helpers/page.ts`; its three tests keep their assertions.

- [ ] **Step 1: Write the failing tests** in `test/site-links.test.ts`

Fixture served by the default fake `fetch`:

```ts
const odd = 'Ünï & "Co" + $';
const data = {
    artists: [["Drake", 1, 0], ["Kendrick Lamar", -1, -1], [odd, 0, 1]],
    tracks: [["One", "1234567890123456789012"], ["Two", "abcdefghijklmnopqrstuv"]],
    aliases: {},
};
```

| Test name | Do | Assert |
|---|---|---|
| a link opens the result with the stored name | load `?artist=%20drake%20`, settle | `searched-artist-name` is `Drake`; address `?artist=Drake`; one history entry |
| searching and random add history | `submit("drake")`, then `random()` | address is `?artist=Drake` after submit; entries grow by one per new result |
| unusual names survive a link | `submit(odd)`, load a new page at that address | `searched-artist-name` equals `odd`; degree `2` |
| back to home clears the result | `submit("Drake")`, `back()` | `artist-result` has class `hidden`; `tracks` has no children; input empty |
| unknown names show a message | `submit` `nobody`, `constructor`, `"a".repeat(101)` | `search-error` is the not-found copy; address `''` |
| an unknown link keeps its address | load `?artist=nobody` | not-found copy; address unchanged |
| controls wait for the data | `fetch` never resolves; `submit("Drake")` | both buttons disabled; no error; address unchanged |
| load failures show a message | `fetch` rejects; returns `ok: false`; `json()` rejects | load-failure copy; buttons disabled |

- [ ] **Step 2:** Run `npm test`. Expected: the new tests FAIL; the rendering tests still pass.
- [ ] **Step 3: Implement** the behaviour above in `formScript.js` and `index.html`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS
- [ ] **Step 5: Commit**

```bash
git add src/formScript.js src/index.html test/helpers/page.ts test/site-links.test.ts test/browser-render.test.ts
git commit -m "feat: search in the browser with shareable artist links"
```

### Task 4: Replace Express with Cloudflare configuration

**Files:**
- Create: `wrangler.jsonc`, `.nvmrc` (`22`), `test/deploy-config.test.ts`
- Delete: `server.ts`, `src/app.ts`, `test/app.test.ts`, `scripts/dev.cjs`
- Modify: `package.json`, `package-lock.json`, `tsconfig.json` (drop `server.ts`), `.gitignore` (add `/.wrangler`), `README.md`, `docs/operations.md`

**Interfaces:**
- Consumes: `npm run build` producing `dist/`
- Produces: a Worker named `six-degrees-of-kendrick`; `npm run dev` = `npm run build && wrangler dev`

`wrangler.jsonc` (keep it comment-free so the test can parse it):

```json
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "six-degrees-of-kendrick",
  "compatibility_date": "2026-12-27",
  "assets": { "directory": "./dist" },
  "routes": [{ "pattern": "sixdegreesofkendrick.com", "custom_domain": true }]
}
```

`package.json`: remove `express`, `express-rate-limit`, `helmet`, `@types/express` and the `start` script; add `wrangler` to `devDependencies`; `engines.node` is `>=22.19.0`.

- [ ] **Step 1: Write the failing test** `serves static files only on the production domain`

```ts
const config = JSON.parse(readFileSync(path.resolve("wrangler.jsonc"), "utf8"));
assert.equal(config.name, "six-degrees-of-kendrick");
assert.equal(config.main, undefined);
assert.equal(config.assets.directory, "./dist");
assert.deepEqual(config.routes, [{ pattern: "sixdegreesofkendrick.com", custom_domain: true }]);
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, no `wrangler.jsonc`.
- [ ] **Step 3: Make the changes.** Use `npm uninstall` and `npm install -D wrangler` so the lockfile follows. In the docs, replace server instructions with build, preview and deploy ones, and remove the rate-limit and `NODE_ENV` notes.
- [ ] **Step 4: Verify**

Run: `npm test && npm audit`
Expected: PASS, and `found 0 vulnerabilities`. CI fails on any finding; if Wrangler brings one in, stop and report it.

- [ ] **Step 5: Check the real site locally**

Run `npm run dev`, then `curl -sI http://localhost:8787/` shows the headers from Task 2. In a browser: search, random, open `/?artist=Drake`, back button, a Spotify player loads, no console errors.

- [ ] **Step 6: Commit**

```bash
git add -u server.ts src/app.ts test/app.test.ts scripts/dev.cjs package.json package-lock.json tsconfig.json .gitignore README.md docs/operations.md
git add wrangler.jsonc .nvmrc test/deploy-config.test.ts
git commit -m "feat: deploy as Cloudflare static assets, remove Express"
```

### Task 5: Go live

- [ ] **Step 1:** Ask, then push `static-site` and open a pull request. Wait for CI to pass.
- [ ] **Step 2 (you):** Merge the pull request.
- [ ] **Step 3 (you authorise GitHub):** Cloudflare dashboard > Workers & Pages > Create application > GitHub > `rrtyagii/6-degrees-of-kendrick`. Name `six-degrees-of-kendrick`, build command `npm run build`, deploy command `npx wrangler deploy`, then Save and Deploy.
- [ ] **Step 4:** Redirect `www`: add a proxied `AAAA` record `www` to `100::`, and a Redirect Rule from `http*://www.*` to `https://${2}`, status 301, preserving the query string.
- [ ] **Step 5: Verify**

| Command | Expected |
|---|---|
| `curl -sI https://sixdegreesofkendrick.com/` | 200 with the security headers |
| `curl -sI http://sixdegreesofkendrick.com/` | redirect to `https`; if not, turn on "Always Use HTTPS" |
| `curl -sI "https://www.sixdegreesofkendrick.com/?artist=Drake"` | 301 to `https://sixdegreesofkendrick.com/?artist=Drake` |
| `curl -s -D - -o /dev/null -H "Accept-Encoding: br, gzip" https://sixdegreesofkendrick.com/paths.json` | 200 with `content-encoding` |

Then repeat the browser checks from Task 4 on the live domain.
