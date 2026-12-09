import { localContextsNotices } from "../constants/localContexts.js";

// Parses Local Contexts (Traditional Knowledge / cultural-rights) data out of
// the verbatim qualified-DC source XML carried in `item.originalRecord`.
//
// RW's CONTENTdm/OAI records are assumed to arrive in EXACTLY this shape, with
// the Dublin Core Terms namespace (dct = http://purl.org/dc/terms/). An item may
// be associated with one OR MORE Local Contexts Projects, and each Project
// carries one OR MORE Notices, so Notices are nested inside their Project to keep
// the Notice-to-Project association:
//
//   <dct:RightsLocalContexts rdf:resource="https://localcontextshub.org/projects/{uuid}">
//     <dct:lc_notice>traditional_knowledge</dct:lc_notice>
//     <dct:lc_notice>attribution_incomplete</dct:lc_notice>
//   </dct:RightsLocalContexts>
//   <dct:RightsLocalContexts rdf:resource="https://localcontextshub.org/projects/{other}">
//     <dct:lc_notice>open_to_collaborate</dct:lc_notice>
//   </dct:RightsLocalContexts>
//
// This runs at DISPLAY time, both server-side (Next.js SSR) and in the browser,
// so it must not depend on DOMParser. It uses dependency-free regex matching.
//
// Returns an array of project groups — `[{ projectUri, notices: [code, ...] }]`
// — one per Project that has a valid Hub URI AND at least one notice that
// validates against the closed constants/localContexts.js vocabulary. A Project
// with no valid notice is dropped; unknown `notice_type` codes are excluded;
// duplicate codes within a Project are collapsed; and repeated Projects (same
// URI) are merged. The array is empty when there is nothing valid to show.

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

// `\b` after the tag name keeps us from matching a longer element that shares
// the prefix. The first group captures the container's attributes (where the
// project URI lives); the second captures its inner content (the notices).
const PROJECT_PATTERN =
  /<dct:RightsLocalContexts\b([^>]*)>([\s\S]*?)<\/dct:RightsLocalContexts>/g;
const NOTICE_PATTERN = /<dct:lc_notice\b[^>]*>([\s\S]*?)<\/dct:lc_notice>/g;
// The project URI is the value of the `rdf:resource` (or bare `resource`)
// attribute on the container's start tag. This walks complete name="value"
// pairs with a single linear left-to-right scan (no backtracking regex on the
// uncontrolled record), so a lookalike name (`data-resource`) or a decoy inside
// another attribute's value is never read as the resource attribute.
const isSpace = (ch) => ch === " " || ch === "\t" || ch === "\n" || ch === "\r";

const projectUriFromAttrs = (attrs) => {
  let i = 0;
  while (i < attrs.length) {
    const eq = attrs.indexOf("=", i);
    if (eq === -1) break;
    const name = attrs.slice(i, eq).trim();

    let j = eq + 1;
    while (j < attrs.length && isSpace(attrs[j])) j++;
    const quote = attrs[j];
    if (quote !== '"' && quote !== "'") {
      // Not a quoted value; skip this `=` and keep scanning.
      i = eq + 1;
      continue;
    }
    const close = attrs.indexOf(quote, j + 1);
    if (close === -1) break;

    if (name === "rdf:resource" || name === "resource") {
      return decodeXmlEntities(attrs.slice(j + 1, close)).trim();
    }
    // Resume past this whole value so quotes/`=` inside it are never reparsed.
    i = close + 1;
  }
  return null;
};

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
  const xml = toXmlString(originalRecord);
  if (!xml) return [];

  // Fast path for the common case: almost no record carries these elements, so
  // skip the backtracking regex scan unless a project container is present.
  if (!xml.includes("<dct:RightsLocalContexts")) return [];

  // Group validated notices by project URI, merging repeated project containers
  // and preserving first-seen order of both projects and notices.
  const byUri = new Map();
  for (const project of xml.matchAll(PROJECT_PATTERN)) {
    const projectUri = projectUriFromAttrs(project[1]);
    if (!projectUri || !isValidProjectUri(projectUri)) continue;

    const notices = byUri.get(projectUri) ?? [];
    for (const match of project[2].matchAll(NOTICE_PATTERN)) {
      const code = decodeXmlEntities(match[1]).trim();
      if (
        Object.prototype.hasOwnProperty.call(localContextsNotices, code) &&
        !notices.includes(code)
      ) {
        notices.push(code);
      }
    }
    if (notices.length > 0) byUri.set(projectUri, notices);
  }

  return [...byUri.entries()].map(([projectUri, notices]) => ({
    projectUri,
    notices,
  }));
};

export default parseLocalContexts;
