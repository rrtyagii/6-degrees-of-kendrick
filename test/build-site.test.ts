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
    assert.match(headers, /script-src 'self';/);
    assert.match(headers, /frame-src 'self' https:\/\/open\.spotify\.com/);
    assert.match(headers, /Strict-Transport-Security: max-age=31536000; includeSubDomains/);
});
