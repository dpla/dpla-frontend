import decodeHTMLEntities from "./decodeHTMLEntities.js";

// A tag: "<" or "</" then a letter, up to a ">" outside any quoted attribute
// value. A "<" not followed by a letter ("3 < 5") is text. A match gives up at
// the next "<", so unclosed tags cannot make it rescan the rest of the text.
const TAG = /<\/?([a-z][a-z0-9]*)(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
const BLOCK_TAG =
  /^(?:p|div|br|hr|li|ul|ol|dt|dd|h[1-6]|blockquote|section|figure|figcaption|table|tr|td|th)$/i;

// Block elements and line breaks separate words; inline tags (<em>, <sup>,
// <span>) sit inside them. Repeated until nothing changes, so no tag is left
// in the text ("<<b>script>"). This makes readable text for <title> and meta
// tags, which React escapes; it is not an HTML sanitizer.
const withoutTags = (text) => {
  let previous;
  let current = text;
  do {
    previous = current;
    current = current.replace(TAG, (_, name) =>
      BLOCK_TAG.test(name) ? " " : "",
    );
  } while (current !== previous);
  return current;
};

// One line of plain text for <title> and meta tags, from text that may hold
// HTML (WordPress) or Markdown (PSS, exhibitions): tags dropped, Markdown
// links reduced to their text, emphasis marks and heading or quote markers
// removed (a heading's "#" is followed by a space; "#MeToo" is text), then
// entities decoded, so an encoded "&gt;" or "&#42;" stays as written, and
// whitespace collapsed
export const toPlainText = (text) => {
  if (typeof text !== "string") return "";
  const withoutMarkdown = withoutTags(text)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:#+(?=\s|$)|>)\s*/gm, "")
    .replace(/\*+/g, "")
    .replace(/(?<![\p{L}\p{M}\p{N}_])_+|_+(?![\p{L}\p{M}\p{N}_])/gu, "");
  return decodeHTMLEntities(withoutMarkdown)
    .replace(/\s*\[…\]/g, "…")
    .replace(/\s+/g, " ")
    .trim();
};

// At most max characters, cut at a word boundary, with an ellipsis when cut.
// Unlike truncateString (shared with another site), it never splits a word.
export const truncateAtWord = (text, max) => {
  if (!text || text.length <= max) return text;
  // Room for the ellipsis; drop a word cut in half, unless that leaves little
  const lastSpace = text.lastIndexOf(" ", max - 1);
  const kept = text.slice(0, lastSpace > max / 2 ? lastSpace : max - 1);
  // A cut inside an emoji would leave half of its surrogate pair
  return `${kept.replace(/[\uD800-\uDBFF]$/, "").replace(/[\s.,;:!?–—-]+$/, "")}…`;
};
