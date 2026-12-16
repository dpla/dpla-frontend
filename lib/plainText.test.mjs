import { test } from "node:test";
import assert from "node:assert/strict";
import { toPlainText, truncateAtWord } from "./plainText.js";
import decodeHTMLEntities from "./decodeHTMLEntities.js";

test("decodes named, decimal and hex entities", () => {
  assert.equal(
    decodeHTMLEntities("What&#8217;s Ahead &amp; Beyond &#x2019;&hellip;"),
    "What’s Ahead & Beyond ’…",
  );
  assert.equal(decodeHTMLEntities("&bogus; &#0;"), "&bogus; &#0;");
});

test("decodes accented letters and symbols, case-sensitively", () => {
  assert.equal(
    decodeHTMLEntities("&eacute;&Eacute;&uuml;&ntilde; &copy; &trade;"),
    "éÉüñ © ™",
  );
  assert.equal(decodeHTMLEntities("&EACUTE;"), "&EACUTE;");
  assert.equal(decodeHTMLEntities("&aring;&oslash;&euro;&frac12;&AMP;"), "åø€½&");
});

test("keeps words whole across inline tags, apart across block tags", () => {
  assert.equal(
    toPlainText("19<sup>th</sup>-Century <em>Native</em> Narratives"),
    "19th-Century Native Narratives",
  );
  assert.equal(
    toPlainText("<p>One.</p><p>Two.</p>Three<br>Four"),
    "One. Two. Three Four",
  );
});

test("removes HTML tags and entities", () => {
  assert.equal(
    toPlainText("<p>AI &amp; Public Libraries</p>\n"),
    "AI & Public Libraries",
  );
});

test("removes Markdown emphasis, links and heading marks", () => {
  assert.equal(
    toPlainText("An 1884 illustration from *Harper's Magazine*, _Shays's mob_"),
    "An 1884 illustration from Harper's Magazine, Shays's mob",
  );
  assert.equal(
    toPlainText(
      "## Overview\n\nSee [the map](https://dp.la/x) of ***Vermont***.",
    ),
    "Overview See the map of Vermont.",
  );
  assert.equal(toPlainText("snake_case_name stays"), "snake_case_name stays");
});

test("ignores non-strings", () => {
  assert.equal(toPlainText(undefined), "");
  assert.equal(toPlainText(null), "");
});

test("truncates at a word boundary with an ellipsis", () => {
  assert.equal(truncateAtWord("short", 10), "short");
  assert.equal(
    truncateAtWord("The quick brown fox jumps over the lazy dog", 20),
    "The quick brown fox…",
  );
  assert.equal(truncateAtWord("Taking stock, then more", 15), "Taking stock…");
  assert.ok(truncateAtWord("a".repeat(100), 20).length <= 20);
});
