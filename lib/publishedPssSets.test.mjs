import test from "node:test";
import assert from "node:assert";
import {
  onlyPublished,
  getPublishedPssSlugs,
  resetPublishedPssSlugs,
} from "./publishedPssSets.js";

const id = (slug) => `https://dp.la/primary-source-sets/sets/${slug}`;
const listOf = (...slugs) => ({
  numberOfItems: slugs.length,
  itemListElement: slugs.map((slug) => ({ "@id": id(slug) })),
});
const ok = (body) => new Response(JSON.stringify(body), { status: 200 });

console.warn = () => {};
console.error = () => {};
const realFetch = globalThis.fetch;
const realNow = Date.now;
test.afterEach(() => {
  globalThis.fetch = realFetch;
  Date.now = realNow;
  resetPublishedPssSlugs();
});

test("onlyPublished keeps published sets, in their order", () => {
  const related = [
    { "@id": id("draft") },
    { "@id": id("space-race") },
    { "@id": id("aviation") },
  ];
  assert.deepEqual(
    onlyPublished(related, new Set(["aviation", "space-race"])),
    [related[1], related[2]],
  );
});

test("onlyPublished keeps nothing when there is no list to check against", () => {
  assert.deepEqual(onlyPublished([{ "@id": id("aviation") }], null), []);
});

test("onlyPublished tolerates a missing list of sets and malformed entries", () => {
  assert.deepEqual(onlyPublished(undefined, new Set(["aviation"])), []);
  assert.deepEqual(
    onlyPublished([null, {}, { "@id": 5 }], new Set(["aviation"])),
    [],
  );
});

test("getPublishedPssSlugs reads the list once for calls close together", async () => {
  let calls = 0;
  globalThis.fetch = async () => (calls++, ok(listOf("aviation")));
  const [a, b] = await Promise.all([
    getPublishedPssSlugs(),
    getPublishedPssSlugs(),
  ]);
  const c = await getPublishedPssSlugs();
  assert.equal(calls, 1);
  assert.ok(a.has("aviation") && b === a && c === a);
});

// Lets a refresh started behind a returned list finish
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("getPublishedPssSlugs refreshes behind the list it returns, once a minute", async () => {
  let now = 1_000_000;
  Date.now = () => now;
  let live = ["aviation"];
  let calls = 0;
  globalThis.fetch = async () => (calls++, ok(listOf(...live)));
  await getPublishedPssSlugs();
  live = ["aviation", "space-race"];
  now += 59_000;
  assert.ok(!(await getPublishedPssSlugs()).has("space-race"));
  assert.equal(calls, 1);
  now += 2_000;
  // This call starts the refresh but answers from the list it already has
  assert.ok(!(await getPublishedPssSlugs()).has("space-race"));
  await settle();
  assert.equal(calls, 2);
  assert.ok((await getPublishedPssSlugs()).has("space-race"));
});

for (const [name, failing] of [
  ["a 500", async () => new Response("nope", { status: 500 })],
  [
    "a network error",
    async () => {
      throw new TypeError("fetch failed");
    },
  ],
  [
    "a body that is not a set list",
    async () => new Response("<html>", { status: 200 }),
  ],
]) {
  test(`getPublishedPssSlugs returns null after ${name} when it has no list`, async () => {
    globalThis.fetch = failing;
    assert.equal(await getPublishedPssSlugs(), null);
  });
}

test("getPublishedPssSlugs waits a minute before retrying a failed read", async () => {
  let now = 1_000_000;
  Date.now = () => now;
  let calls = 0;
  globalThis.fetch = async () => (
    calls++,
    new Response("nope", { status: 500 })
  );
  assert.equal(await getPublishedPssSlugs(), null);
  assert.equal(await getPublishedPssSlugs(), null);
  assert.equal(calls, 1);
  now += 61_000;
  globalThis.fetch = async () => (calls++, ok(listOf("aviation")));
  assert.ok((await getPublishedPssSlugs()).has("aviation"));
  assert.equal(calls, 2);
});

test("getPublishedPssSlugs keeps the last list when a later read fails", async () => {
  let now = 1_000_000;
  Date.now = () => now;
  globalThis.fetch = async () => ok(listOf("aviation"));
  await getPublishedPssSlugs();
  now += 61_000;
  globalThis.fetch = async () => new Response("nope", { status: 500 });
  await getPublishedPssSlugs();
  await settle();
  assert.ok((await getPublishedPssSlugs()).has("aviation"));
});
