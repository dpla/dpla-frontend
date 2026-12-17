import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const saved = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    get length() {
      return saved.size;
    },
    key: (i) => [...saved.keys()][i] ?? null,
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, String(value)),
    removeItem: (key) => void saved.delete(key),
  },
});

const { getLocalForageItem, renameList, setItemInList, setLocalForageItem } =
  await import("./localForage/index.js");

beforeEach(async () => {
  saved.clear();
  await setLocalForageItem("list", {
    uuid: "list",
    name: "Old name",
    selectedHash: { a: "a" },
    count: 1,
    createdAt: 1,
  });
});

test("item changes and renames keep each other's changes", async () => {
  await setItemInList("list", "b", true);
  await setItemInList("list", "c", true);
  await renameList("list", "New name");
  await setItemInList("list", "a", false);

  const { updatedAt, ...list } = await getLocalForageItem("list");
  assert.deepEqual(list, {
    uuid: "list",
    name: "New name",
    selectedHash: { b: "b", c: "c" },
    count: 2,
    createdAt: 1,
  });
  assert.ok(updatedAt > 1);
});

test("changing a deleted list rejects and does not recreate it", async () => {
  await assert.rejects(setItemInList("gone", "a", true));
  await assert.rejects(renameList("gone", "Name"));
  assert.equal(await getLocalForageItem("gone"), null);
});
