import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

test("serves static files only on the production domain", () => {
    const config = JSON.parse(readFileSync(path.resolve("wrangler.jsonc"), "utf8"));
    assert.equal(config.name, "six-degrees-of-kendrick");
    assert.equal(config.main, undefined);
    assert.equal(config.assets.directory, "./dist");
    assert.deepEqual(config.routes, [{ pattern: "sixdegreesofkendrick.com", custom_domain: true }]);
});
