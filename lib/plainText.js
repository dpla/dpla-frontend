import decodeHTMLEntities from "./decodeHTMLEntities.js";

// One line of plain text for <title> and meta tags, from text that may hold
// HTML (WordPress) or Markdown (PSS, exhibitions): tags dropped, entities
// decoded, Markdown links reduced to their text, emphasis marks and heading
// or quote markers removed, whitespace collapsed
export const toPlainText = (text) => {
  if (typeof text !== "string") return "";
  // Block elements and line breaks separate words; inline tags (<em>,
  // <sup>, <span>) sit inside them
  const withoutTags = text
    .replace(
      /<\/?(?:p|div|br|hr|li|ul|ol|dt|dd|h[1-6]|blockquote|section|figure|figcaption|table|tr|td|th)\b[^>]*>/gi,
      " ",
    )
    .replace(/<[^>]*>/g, "");
  return decodeHTMLEntities(withoutTags)
    .replace(/\s*\[…\]/g, "…")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(#+|>)\s*/gm, "")
    .replace(/\*+/g, "")
    .replace(/(?<!\w)_+|_+(?!\w)/g, "")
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
  return `${kept.replace(/[\s.,;:!?–—-]+$/, "")}…`;
};
