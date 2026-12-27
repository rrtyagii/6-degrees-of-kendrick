import type { Graph } from "./graph";

export type PathData = {
    artists: Array<[name: string, parent: number, track: number]>; // sorted by name.localeCompare; Kendrick has -1, -1
    tracks: Array<[name: string, spotifyId: string]>;
    aliases: Record<string, number>; // trimmed lowercase name -> index, only where connected names collide
};

export function buildPathData(graph: Graph): PathData {
    const parents = graph.parentLinks();
    const connected = Array.from(graph.nodes.keys())
        .filter(name => name === "Kendrick Lamar" || parents.has(name));
    const sorted = [...connected].sort((a, b) => a.localeCompare(b));
    const indexes = new Map(sorted.map((name, index) => [name, index]));

    const tracks: PathData["tracks"] = [];
    const trackIndexes = new Map<string, number>();
    const artists = sorted.map((name): PathData["artists"][number] => {
        const link = parents.get(name);
        if (!link) return [name, -1, -1];
        const key = JSON.stringify([link.track.name, link.track.spotifyId]);
        let track = trackIndexes.get(key);
        if (track === undefined) {
            track = tracks.push([link.track.name, link.track.spotifyId]) - 1;
            trackIndexes.set(key, track);
        }
        return [name, indexes.get(link.previous)!, track];
    });

    // Graph order, not sorted order, decides which spelling wins, as Graph.findNode does.
    const spellings = new Map<string, string[]>();
    for (const name of connected) {
        const normalized = name.trim().toLowerCase();
        spellings.set(normalized, [...spellings.get(normalized) ?? [], name]);
    }
    // fromEntries keeps a name such as "__proto__" as an ordinary key.
    const aliases = Object.fromEntries(Array.from(spellings)
        .filter(([, names]) => names.length > 1)
        .map(([normalized, names]) => [normalized, indexes.get(names[0])!]));

    return { artists, tracks, aliases };
}
