import { test } from "node:test";
import assert from "node:assert/strict";
import htmlBreaksToParagraphs from "./htmlBreaksToParagraphs.js";

test("turns each <br> form into a paragraph break", () => {
  assert.equal(
    htmlBreaksToParagraphs("a<br>b<br/>c<br />d<BR>e"),
    "a\n\nb\n\nc\n\nd\n\ne",
  );
});

test("leaves text without breaks, and non-strings, alone", () => {
  assert.equal(htmlBreaksToParagraphs("no breaks"), "no breaks");
  assert.equal(htmlBreaksToParagraphs(undefined), undefined);
});
