import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SUBJECT,
  TIME_PERIOD,
  termSlug,
  termQuery,
  setFilters,
  filterSets,
} from "./pssTerms.js";

const subject = (name, identifier) => ({
  disambiguatingDescription: SUBJECT,
  name,
  ...(identifier && { identifier }),
});
const period = (name, identifier) => ({
  disambiguatingDescription: TIME_PERIOD,
  name,
  ...(identifier && { identifier }),
});
const author = (name, identifier) => ({
  name,
  affiliation: { name: "A School" },
  ...(identifier && { identifier }),
});

// One set as published with identifiers, one from before them
const withIds = {
  "@id": "a",
  about: [
    subject("African Americans", "african-american-experience"),
    subject("Space Travel", "space-travel"),
    period(
      "Civil War and Reconstruction (1850-1877)",
      "civil-war-and-reconstruction-1850-1877",
    ),
  ],
  author: [author("Franky Abbott", "franky-abbott")],
};
const withoutIds = {
  "@id": "b",
  about: [subject("US History"), subject("African Americans")],
  author: [author("Kerry Dunne")],
};
const sets = [withIds, withoutIds];
const ids = (query) =>
  filterSets(sets, setFilters(sets, query)).map((s) => s["@id"]);

test("a term links by its identifier, or by its name without one", () => {
  assert.equal(
    termSlug(subject("Social Movements", "cultural-movements")),
    "cultural-movements",
  );
  assert.equal(termSlug(subject("Social Movements")), "cultural-movements");
  assert.equal(
    termSlug(period("Postwar United States (1945 to early 1970s)")),
    "postwar-united-states-1945-to-early-1970s",
  );
  assert.equal(termSlug(subject("Not In The Constants")), undefined);
  assert.deepEqual(termQuery(subject("Women")), { subject: "women" });
  assert.deepEqual(termQuery(period("x", "era-x")), { timePeriod: "era-x" });
});

test("menus list the terms sets use, in menu order, new ones last", () => {
  const { menus } = setFilters(sets);
  assert.deepEqual(
    menus.subject.map((o) => o.value),
    [
      "all-subjects",
      "us-history",
      "african-american-experience",
      "space-travel",
    ],
  );
  assert.deepEqual(
    menus.timePeriod.map((o) => o.value),
    ["all-time-periods", "civil-war-and-reconstruction-1850-1877"],
  );
});

test("a chosen filter stays in the menu, in order, when no set has it", () => {
  const { menus } = setFilters(sets, { subject: "women" });
  assert.equal(menus.subject.at(-2).value, "women");
});

test("sets filter by term slug, with or without identifiers, and by author", () => {
  assert.deepEqual(ids({ subject: "african-american-experience" }), ["a", "b"]);
  assert.deepEqual(ids({ subject: "us-history" }), ["b"]);
  assert.deepEqual(ids({ subject: "space-travel" }), ["a"]);
  assert.deepEqual(
    ids({
      subject: "african-american-experience",
      timePeriod: "civil-war-and-reconstruction-1850-1877",
    }),
    ["a"],
  );
  assert.deepEqual(ids({ subject: "all-subjects" }), ["a", "b"]);
  assert.deepEqual(ids({ author: "franky-abbott" }), ["a"]);
  assert.equal(
    setFilters(sets, { author: "franky-abbott" }).author.name,
    "Franky Abbott",
  );
});

test("an unknown subject, period or author is ignored", () => {
  assert.deepEqual(ids({ subject: "no-such" }), ["a", "b"]);
  assert.deepEqual(ids({ timePeriod: "no-such" }), ["a", "b"]);
  assert.deepEqual(ids({ author: "nobody" }), ["a", "b"]);
  assert.equal(setFilters(sets, { author: "nobody" }).author, null);
});
