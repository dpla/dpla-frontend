import { test } from "node:test";
import assert from "node:assert/strict";

import localMarkdownRoute from "./localMarkdownRoute.js";
import { LOCALS } from "../constants/local.js";

test("localMarkdownRoute returns the route entry for a local page", () => {
  const page = localMarkdownRoute(LOCALS.plains2peaks, "/about");
  assert.equal(page.path, "about.md");
  assert.equal(page.title, "About");
});

test("localMarkdownRoute returns undefined for locals without a routes key", () => {
  for (const localId of ["wisconsin", "florida", "nwdh", "njde"]) {
    assert.equal("routes" in LOCALS[localId], false, localId);
    assert.equal(localMarkdownRoute(LOCALS[localId], "/undefined"), undefined);
    assert.equal(localMarkdownRoute(LOCALS[localId], "/about"), undefined);
  }
});

test("localMarkdownRoute returns undefined for an unknown local or path", () => {
  assert.equal(localMarkdownRoute(undefined, "/undefined"), undefined);
  assert.equal(
    localMarkdownRoute(LOCALS.plains2peaks, "/undefined"),
    undefined,
  );
  assert.equal(
    localMarkdownRoute(LOCALS.plains2peaks, "/about/missing"),
    undefined,
  );
});
