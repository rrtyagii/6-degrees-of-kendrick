import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import vm from "node:vm";
import { artistData, loadPage, odd } from "./helpers/page";

const notFound = "Artist not found or is not connected to Kendrick Lamar";
const loadFailure = "Unable to load artist data. Please reload the page.";

type Page = ReturnType<typeof loadPage>;
const open = async (options?: Parameters<typeof loadPage>[0]) => {
    const page = loadPage(options);
    await page.settled();
    return page;
};
const text = (page: Page, id: string) => page.element(id).textContent;
const disabled = (page: Page) => [
    page.element("search-form").querySelector().disabled,
    page.element("random-button").disabled,
];

test("a link opens the result with the stored name", async () => {
    const page = await open({ url: "?artist=%20drake%20" });
    assert.equal(text(page, "searched-artist-name"), "Drake");
    assert.equal(page.element("artist").value, "Drake");
    assert.equal(page.address(), "?artist=Drake");
    assert.equal(page.entries(), 1);
});

test("searching and random add history", async () => {
    const requests: string[] = [];
    const page = await open({
        fetch: async url => {
            requests.push(url);
            return { ok: true, json: async () => artistData };
        },
    });
    page.submit("drake");
    assert.equal(page.address(), "?artist=Drake");
    assert.equal(page.entries(), 2);
    page.submit("Drake");
    assert.equal(page.entries(), 2);

    // The last connected artist in the data is the odd one.
    vm.runInContext("Math.random = () => 0.99", page.context);
    page.random();
    assert.equal(text(page, "searched-artist-name"), odd);
    assert.equal(page.entries(), 3);
    page.random();
    assert.equal(page.entries(), 3);

    page.back();
    assert.equal(page.address(), "?artist=Drake");
    assert.equal(text(page, "searched-artist-name"), "Drake");
    assert.equal(page.entries(), 3);
    assert.deepEqual(requests, ["paths.json"]);
});

test("unusual names survive a link", async () => {
    const first = await open();
    first.submit(odd);
    const second = await open({ url: first.address() });
    assert.equal(text(second, "searched-artist-name"), odd);
    assert.equal(text(second, "degree-of-separation"), "2");
});

test("back to home clears the result", async () => {
    const page = await open();
    page.submit("Drake");
    assert.equal(page.element("artist-result").classList.contains("hidden"), false);
    assert.equal(page.element("tracks").children.length, 1);
    page.back();
    assert.equal(page.address(), "");
    assert.equal(page.element("artist-result").classList.contains("hidden"), true);
    assert.equal(page.element("tracks").children.length, 0);
    assert.equal(page.element("artist").value, "");
    assert.equal(text(page, "search-error"), "");
});

test("unknown names show a message", async () => {
    const page = await open();
    for (const name of ["nobody", "constructor", "__proto__", "a".repeat(101)]) {
        page.submit(name);
        assert.equal(text(page, "search-error"), notFound, name);
        assert.equal(page.element("search-error").classList.contains("hidden"), false, name);
        assert.equal(page.address(), "", name);
        assert.equal(page.entries(), 1, name);
    }
    page.submit("Drake");
    assert.equal(text(page, "search-error"), "");
    page.submit("nobody");
    assert.equal(page.address(), "");
    assert.equal(page.entries(), 3);
    assert.equal(page.element("artist-result").classList.contains("hidden"), true);
    assert.equal(page.element("tracks").children.length, 0);
});

test("an unknown link keeps its address", async () => {
    const page = await open({ url: "?artist=nobody" });
    assert.equal(text(page, "search-error"), notFound);
    assert.equal(page.address(), "?artist=nobody");
    assert.equal(page.entries(), 1);
});

test("controls wait for the data", async () => {
    let arrive = () => {};
    const page = await open({
        fetch: () => new Promise(resolve => {
            arrive = () => resolve({ ok: true, json: async () => artistData });
        }),
    });
    assert.equal(page.submit("Drake"), true);
    assert.deepEqual(disabled(page), [true, true]);
    assert.equal(text(page, "search-error"), "");
    assert.equal(page.address(), "");
    assert.equal(page.entries(), 1);

    arrive();
    await page.settled();
    assert.deepEqual(disabled(page), [false, false]);
    assert.equal(page.element("artist").value, "Drake");
});

test("load failures show a message", async () => {
    const failures: Parameters<typeof loadPage>[0][] = [
        { fetch: async () => { throw new Error("offline"); } },
        { fetch: async () => ({ ok: false, json: async () => artistData }) },
        { fetch: async () => ({ ok: true, json: async () => { throw new SyntaxError("bad JSON"); } }) },
    ];
    for (const failure of failures) {
        const page = await open(failure);
        page.submit("Drake");
        assert.equal(text(page, "search-error"), loadFailure);
        assert.equal(page.element("search-error").classList.contains("hidden"), false);
        assert.deepEqual(disabled(page), [true, true]);
        assert.equal(page.address(), "");
    }
});

test("suggestions come from the loaded data", async () => {
    const page = await open();
    const input = page.element("artist");
    const list = page.element("autocomplete-results");
    const type = async (value: string) => {
        input.value = value;
        input.dispatch("input");
        await delay(250);
    };

    await type("d");
    assert.equal(list.children.length, 0);
    await type("dr");
    assert.deepEqual(list.children.map(item => item.textContent), ["Drake", "Kendrick Lamar"]);
    assert.equal(list.classList.contains("hidden"), false);
    list.children[0].dispatch("click");
    assert.equal(input.value, "Drake");
    assert.equal(list.children.length, 0);
    assert.equal(list.classList.contains("hidden"), true);
});
