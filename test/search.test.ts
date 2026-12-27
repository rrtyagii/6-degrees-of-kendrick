import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { deserialize, Graph } from "../src/lib/graph";
import { buildPathData } from "../src/lib/path-data";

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

// localeCompare sorts "Sykes" first, so only the alias table can pick "SYKES" here.
test("colliding spellings follow graph order rather than sorted order", () => {
    const graph = new Graph();
    graph.addEdge("Kendrick Lamar", "SYKES", track);
    graph.addEdge("Kendrick Lamar", "Sykes", track);
    assert.equal(load(graph).find("sykes").artist, "SYKES");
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
