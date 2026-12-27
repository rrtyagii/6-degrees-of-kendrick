import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

type Listener = (event: { target: Element; preventDefault(): void }) => void;

export class Element {
    children: Element[] = [];
    textContent = "";
    className = "";
    hidden = false;
    disabled = false;
    value = "";
    type = "";
    src = "";
    loading = "";
    width = "";
    height = "";
    title = "";
    allow = "";
    sandbox = "";
    referrerPolicy = "";
    private classes = new Set<string>();
    private listeners = new Map<string, Listener>();
    private button?: Element;
    classList = {
        add: (name: string) => { this.classes.add(name); },
        remove: (name: string) => { this.classes.delete(name); },
        contains: (name: string) => this.classes.has(name),
        toggle: (name: string, force: boolean) => {
            if (force) this.classes.add(name);
            else this.classes.delete(name);
        },
    };

    constructor(public tagName = "div") {}
    get firstElementChild() { return this.children[0] ?? null; }
    append(...children: Element[]) { this.children.push(...children); }
    replaceChildren(...children: Element[]) { this.children = children; }
    addEventListener(type: string, listener: Listener) { this.listeners.set(type, listener); }
    // Returns whether the listener cancelled the browser's default action.
    dispatch(type: string) {
        let prevented = false;
        this.listeners.get(type)?.({ target: this, preventDefault() { prevented = true; } });
        return prevented;
    }
    querySelector() { return this.button ??= new Element("button"); }
    contains(target: Element): boolean { return target === this || this.children.some(child => child.contains(target)); }
    setAttribute() {}
    focus() {}
}

export const odd = 'Ünï & "Co" + $';
export const artistData = {
    artists: [["Drake", 1, 0], ["Kendrick Lamar", -1, -1], [odd, 0, 1]],
    tracks: [["One", "1234567890123456789012"], ["Two", "abcdefghijklmnopqrstuv"]],
    aliases: {},
};

type Fetch = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;
const serveArtists: Fetch = async () => ({ ok: true, json: async () => artistData });

// Runs the browser scripts against a fake DOM and history. `url` is the opening query string.
export function loadPage({ url = "", fetch = serveArtists }: { url?: string; fetch?: Fetch } = {}) {
    const nodes = new Map<string, Element>();
    const element = (id: string) => {
        if (!nodes.has(id)) nodes.set(id, new Element());
        return nodes.get(id)!;
    };
    const document = {
        getElementById: element,
        createElement(tag: string) { return new Element(tag); },
        addEventListener() {},
    };

    const addresses = [new URL(url, "https://example.test/")];
    let current = 0;
    let popState = () => {};
    const window = {
        addEventListener(type: string, listener: () => void) {
            if (type === "popstate") popState = listener;
        },
    };
    const location = { get search() { return addresses[current].search; } };
    const history = {
        pushState(_state: unknown, _title: string, next: string) {
            addresses.splice(current + 1, Infinity, new URL(next, addresses[current]));
            current += 1;
        },
        replaceState(_state: unknown, _title: string, next: string) {
            addresses[current] = new URL(next, addresses[current]);
        },
    };

    const context = vm.createContext({
        document, window, location, history, fetch, URLSearchParams, setTimeout, clearTimeout,
    });
    for (const script of ["src/search.js", "src/formScript.js"]) {
        vm.runInContext(readFileSync(path.resolve(script), "utf8"), context);
    }

    return {
        context,
        element,
        address: () => location.search,
        entries: () => addresses.length,
        submit(name: string) {
            element("artist").value = name;
            return element("search-form").dispatch("submit");
        },
        random() { element("random-button").dispatch("click"); },
        back() {
            current -= 1;
            popState();
        },
        settled: () => new Promise<void>(resolve => setImmediate(resolve)),
    };
}
