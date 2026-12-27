'use strict';

// Searches the precomputed data from src/lib/path-data.ts.
function createSearch(data) {
    const normalize = name => name.trim().toLowerCase();
    const exact = new Map();
    const insensitive = new Map();
    const entries = data.artists.map(([name], index) => {
        const normalized = normalize(name);
        exact.set(name, index);
        if (!insensitive.has(normalized)) insensitive.set(normalized, index);
        return { name, normalized };
    });
    const collaborators = data.artists.filter(([, parent]) => parent !== -1).map(([name]) => name);

    function indexOf(name) {
        const trimmed = name.trim();
        if (!trimmed || trimmed.length > 100) return undefined;
        if (exact.has(trimmed)) return exact.get(trimmed);
        const normalized = normalize(trimmed);
        return Object.hasOwn(data.aliases, normalized) ? data.aliases[normalized] : insensitive.get(normalized);
    }

    return {
        find(name) {
            const index = indexOf(name);
            if (index === undefined) return null;
            const path = [];
            for (let current = index; data.artists[current][1] !== -1; current = data.artists[current][1]) {
                const [artist, , track] = data.artists[current];
                const [title, spotifyId] = data.tracks[track];
                path.push({ artist, track: { name: title, spotifyId } });
            }
            path.reverse();
            return { artist: data.artists[index][0], degree: path.length, path };
        },

        autocomplete(term) {
            const normalized = normalize(term);
            if (normalized.length < 2) return [];
            const matches = [];
            for (const entry of entries) {
                if (entry.normalized.includes(normalized)) matches.push(entry.name);
                if (matches.length === 10) break;
            }
            return matches;
        },

        random(rng = Math.random) {
            return collaborators[Math.floor(rng() * collaborators.length)];
        },
    };
}
