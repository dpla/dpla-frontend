import { DPLA_ITEM_ID_REGEX } from "../constants/items.js";
import extractItemId from "./extractItemId.js";

// The DPLA item id of a PSS source (a JSON response from the PSS API)
// First choice: the source's own dplaItemId
// Fallbacks, until every source is served with that field: the
// ore:Aggregation reference, then a dp.la item URL inside the citation text
const getItemId = (source) => {
  const stored = source?.dplaItemId;
  if (typeof stored === "string" && DPLA_ITEM_ID_REGEX.test(stored))
    return stored;
  // null says the source has no DPLA item, so the citation is not consulted:
  // it may still name an item that is gone
  if (stored === null) return "";
  const references = source?.mainEntity?.[0]?.["dct:references"];
  if (Array.isArray(references)) {
    const aggregation = references.find(
      (ref) => ref?.["@type"] === "ore:Aggregation",
    );
    const id = aggregation ? extractItemId(aggregation["@id"]) : null;
    // extractItemId returns the whole URL when it finds no item path,
    // so check the shape before trusting it over the citation
    if (id && DPLA_ITEM_ID_REGEX.test(id)) return id;
  }
  const citations = source?.mainEntity?.[0]?.citation;
  for (const entry of Array.isArray(citations) ? citations : []) {
    const match = /dp\.la\/item\/([0-9a-f]{32})/.exec(entry?.text ?? "");
    if (match) return match[1];
  }
  return "";
};

export default getItemId;
