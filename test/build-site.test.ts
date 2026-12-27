import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { buildSite } from "../src/build-site";

test("publishes only the site files and removes stale ones", async t => {
    const out = await mkdtemp(path.join(tmpdir(), "site-"));
    t.after(() => rm(out, { recursive: true, force: true }));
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
    assert.equal(headers, [
        "/*",
        "  Content-Security-Policy: default-src 'self';base-uri 'self';font-src 'self' https: data:;form-action 'self';frame-ancestors 'self';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';style-src 'self';upgrade-insecure-requests;frame-src 'self' https://open.spotify.com",
        "  Cross-Origin-Opener-Policy: same-origin",
        "  Cross-Origin-Resource-Policy: same-origin",
        "  Origin-Agent-Cluster: ?1",
        "  Referrer-Policy: no-referrer",
        "  Strict-Transport-Security: max-age=31536000; includeSubDomains",
        "  X-Content-Type-Options: nosniff",
        "  X-DNS-Prefetch-Control: off",
        "  X-Download-Options: noopen",
        "  X-Frame-Options: SAMEORIGIN",
        "  X-Permitted-Cross-Domain-Policies: none",
        "  X-XSS-Protection: 0",
        "",
    ].join("\n"));
});
