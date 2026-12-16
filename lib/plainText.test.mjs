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
  assert.equal(
    decodeHTMLEntities("&aring;&oslash;&euro;&frac12;&AMP;"),
    "åø€½&",
  );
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

test("keeps text angle brackets and quoted attribute values", () => {
  assert.equal(toPlainText("3 < 5 and 8 > 6"), "3 < 5 and 8 > 6");
  assert.equal(toPlainText("3 &lt; 5 and 8 &gt; 6"), "3 < 5 and 8 > 6");
  assert.equal(toPlainText('<em title="x > y">History</em>'), "History");
});

test("leaves no tag behind when tags are nested in tags", () => {
  assert.equal(toPlainText("<<b>script>alert(1)</b>"), "alert(1)");
  assert.doesNotMatch(toPlainText("a <scr<b></b>ipt> b"), /<\/?[a-z]/i);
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
  assert.equal(toPlainText("café_menu and _café_"), "café_menu and café");
  assert.equal(toPlainText("cafe\u0301_menu"), "cafe\u0301_menu");
});

test("keeps a leading # that belongs to the text", () => {
  assert.equal(toPlainText("#MeToo in the Archives"), "#MeToo in the Archives");
  assert.equal(toPlainText("#1 Hits"), "#1 Hits");
  assert.equal(toPlainText("## Overview\n\nText"), "Overview Text");
});

test("keeps encoded Markdown characters as written", () => {
  assert.equal(toPlainText("&gt; 5 &#42;stars&#42; &#35;1"), "> 5 *stars* #1");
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
  assert.equal(
    truncateAtWord(`${"a".repeat(18)}😀bb`, 20),
    `${"a".repeat(18)}…`,
  );
});
