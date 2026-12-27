import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { deserialize } from "./lib/graph";
import { buildPathData } from "./lib/path-data";

// Everything Cloudflare publishes, as [source, path in the site]. paths.json is generated.
const siteFiles = [
    ["src/index.html", "index.html"],
    ["src/formScript.js", "formScript.js"],
    ["src/search.js", "search.js"],
    ["src/styles/output.css", "styles/output.css"],
    ["public/favicon.ico", "favicon.ico"],
    ["public/_headers", "_headers"],
];

export async function buildSite(outDir: string): Promise<void> {
    await rm(outDir, { recursive: true, force: true });
    for (const [source, destination] of siteFiles) {
        const target = path.join(outDir, destination);
        await mkdir(path.dirname(target), { recursive: true });
        await copyFile(source, target);
    }
    const data = buildPathData(await deserialize());
    await writeFile(path.join(outDir, "paths.json"), JSON.stringify(data));
}

if (require.main === module) {
    buildSite("dist").catch(error => {
        console.error("Site build failed:", error.message);
        process.exitCode = 1;
    });
}
