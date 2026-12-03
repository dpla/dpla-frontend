import { localContextsNotices } from "../constants/localContexts.js";

// Parses Local Contexts (Traditional Knowledge / cultural-rights) data out of
// the verbatim qualified-DC source XML carried in `item.originalRecord`.
//
// RW's CONTENTdm/OAI records are assumed to arrive in EXACTLY this shape, with
// the Dublin Core Terms namespace (dct = http://purl.org/dc/terms/):
//
//   <dct:RightsLocalContexts>https://localcontextshub.org/projects/{uuid}</dct:RightsLocalContexts>
//   <dct:lc_notice>traditional_knowledge</dct:lc_notice>   (one OR MORE)
//
// This runs at DISPLAY time, both server-side (Next.js SSR) and in the browser,
// so it must not depend on DOMParser. It uses dependency-free regex matching.
//
// The returned value is null unless BOTH a valid project URI AND at least one
// notice that validates against the closed constants/localContexts.js
// vocabulary are present. Unknown `notice_type` codes are bad data and are
// dropped; duplicate codes are collapsed, preserving document order.

// Minimal XML entity decode. A project URI and the notice codes are otherwise
// plain text, but an ampersand in a URI query string arrives as &amp;, and a
// code or URI may carry numeric character references (e.g. &#95; for "_").
const XML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
};

// Decodes the five predefined entities and decimal/hex numeric references in a
// single left-to-right pass, so a reference produced by one replacement is not
// decoded again.
const decodeXmlEntities = (value) =>
  value.replace(
    /&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,
    (match) => {
      if (match[1] !== "#") return XML_ENTITIES[match];
      const isHex = match[2] === "x";
      const codePoint = parseInt(match.slice(isHex ? 3 : 2, -1), isHex ? 16 : 10);
      return codePoint > 0x10ffff ? match : String.fromCodePoint(codePoint);
    }
  );

// `\b` after the tag name keeps us from matching a longer element that happens
// to share the prefix, while `[^>]*` tolerates (and ignores) any attributes.
const PROJECT_URI_PATTERN =
  /<dct:RightsLocalContexts\b[^>]*>([\s\S]*?)<\/dct:RightsLocalContexts>/;
const NOTICE_PATTERN = /<dct:lc_notice\b[^>]*>([\s\S]*?)<\/dct:lc_notice>/g;

// A project URI is only trusted when it is an http(s) URL on the Local Contexts
// Hub (production localcontextshub.org or any subdomain, e.g. the sandbox).
// Parsing via URL() also blocks javascript:/data: hrefs from bad source data.
const isValidProjectUri = (uri) => {
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  return host === "localcontextshub.org" || host.endsWith(".localcontextshub.org");
};

// Accepts either the raw XML string or the `item.originalRecord` object
// (which the item page supplies as { stringValue: "<record>...</record>" }).
const toXmlString = (originalRecord) => {
  if (typeof originalRecord === "string") {
    return originalRecord;
  }
  if (
    originalRecord &&
    typeof originalRecord === "object" &&
    typeof originalRecord.stringValue === "string"
  ) {
    return originalRecord.stringValue;
  }
  return null;
};

const parseLocalContexts = (originalRecord) => {
  const raw = toXmlString(originalRecord);
  if (!raw) return null;

  // Strip XML comments first so elements that appear only inside a <!-- ... -->
  // block are not mistaken for live metadata.
  const xml = raw.replace(/<!--[\s\S]*?-->/g, "");

  // Fast path for the common case: almost no record carries these elements, so
  // skip the backtracking regex scan unless the project URI element is present.
  if (!xml.includes("<dct:RightsLocalContexts")) return null;

  const uriMatch = xml.match(PROJECT_URI_PATTERN);
  const projectUri = uriMatch ? decodeXmlEntities(uriMatch[1]).trim() : null;
  if (!projectUri || !isValidProjectUri(projectUri)) return null;

  const notices = [];
  for (const match of xml.matchAll(NOTICE_PATTERN)) {
    const code = decodeXmlEntities(match[1]).trim();
    if (
      Object.prototype.hasOwnProperty.call(localContextsNotices, code) &&
      !notices.includes(code)
    ) {
      notices.push(code);
    }
  }
  if (notices.length === 0) return null;

  return { projectUri, notices };
};

export default parseLocalContexts;
