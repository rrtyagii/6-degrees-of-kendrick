import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

test("the website lockfile excludes maintenance dependencies", () => {
    const lock = JSON.parse(readFileSync(path.resolve("package-lock.json"), "utf8"));
    const forbidden = ["@spotify/", "@supabase/", "dotenv"];
    for (const [entry, info] of Object.entries<any>(lock.packages)) {
        const name = entry.replace(/^.*node_modules\//, "");
        // Wrangler's workers-utils needs dotenv; nothing else, including the website, may depend on it.
        if (name !== "dotenv") assert.ok(!forbidden.some(prefix => name.startsWith(prefix)), entry);
        if (entry !== "node_modules/@cloudflare/workers-utils") {
            assert.ok(!("dotenv" in { ...info.dependencies, ...info.devDependencies,
                ...info.optionalDependencies, ...info.peerDependencies }), entry);
        }
    }
    assert.equal(existsSync(path.resolve("build/src/lib/helper_functions.js")), false);
    assert.equal(existsSync(path.resolve("build/src/lib/populate_database.js")), false);
    assert.equal(existsSync(path.resolve("build/src/lib/fetching_data_spotify.js")), false);
});
