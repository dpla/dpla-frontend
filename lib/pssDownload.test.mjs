import { test } from "node:test";
import assert from "node:assert/strict";
import getDownload from "./pssDownload.js";

const BUCKET = "https://d2jf00asb0fe6y.cloudfront.net/";

test("links a bucket file through dp.la, named after the source", () => {
  assert.deepEqual(
    getDownload(
      '"Lifeline to Berlin" 1964 advertisement',
      `${BUCKET}aviation_085d7190211f6f6d61a14280ace1a29f.jpg`,
      "jpg",
    ),
    {
      href: "https://dp.la/pss-media/aviation_085d7190211f6f6d61a14280ace1a29f.jpg",
      name: "lifeline-to-berlin-1964-advertisement.jpg",
    },
  );
});

test("keeps a file name's encoded characters in the link", () => {
  const { href } = getDownload("A", `${BUCKET}a_06_%20b_thumb.jpg`, "jpg");
  assert.equal(href, "https://dp.la/pss-media/a_06_%20b_thumb.jpg");
});

test("leaves a file elsewhere where it is", () => {
  const iiif = "https://iiif.example.org/image/1/full/max/0/default.jpg";
  assert.equal(getDownload("A", iiif, "jpg").href, iiif);
});

test("takes the type from the URL when the format is missing", () => {
  assert.equal(
    getDownload("A poster", `${BUCKET}x.pdf`, "").name,
    "a-poster.pdf",
  );
});

test("names a file with no known type without an extension", () => {
  assert.equal(
    getDownload(
      "A poster",
      "https://dp.la/thumb/35e8ff67a488ebb4296361dfea93d8a9",
      "",
    ).name,
    "a-poster",
  );
});

test("drops Markdown and keeps the name short", () => {
  const { name } = getDownload(
    `*A Raisin in the Sun* ${"word ".repeat(40)}`,
    `${BUCKET}x.mp4`,
    "mp4",
  );
  assert.match(name, /^a-raisin-in-the-sun-word-/);
  assert.ok(name.length <= 84);
  assert.ok(!name.includes("--") && !/-\.mp4$/.test(name));
});

test("falls back to a generic name when the title has no letters", () => {
  assert.equal(
    getDownload("***", `${BUCKET}x.mp3`, "mp3").name,
    "primary-source.mp3",
  );
});
