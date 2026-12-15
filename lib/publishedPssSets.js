import { safeFetch, safeJson, cancelBodies } from "./safeFetch.js";
import extractSourceSetSlug from "./extractSourceSetSlug.js";

// How often the set list is read. A set published or unpublished since the
// last read shows up, or goes, after the next one.
const TTL_MS = 60_000;

let slugs = null; // Set<string> from the last good read
let lastTry = -Infinity; // when the last read started, whether or not it worked
let pending = null;

// The slugs of the sets in a /pss/sets response, or null if it is not one
function publishedSlugs(list) {
  const items = list?.itemListElement;
  if (!Array.isArray(items)) return null;
  return new Set(
    items.map((item) => extractSourceSetSlug(item?.["@id"])).filter(Boolean),
  );
}

// The sets among `sets` that are published. A set's isRelatedTo can name one
// that is not: it is worked out from every set in the PSS repository,
// published or not. With no list to check against, none are kept.
export function onlyPublished(sets, slugs) {
  if (!Array.isArray(sets) || !slugs) return [];
  return sets.filter((set) => slugs.has(extractSourceSetSlug(set?.["@id"])));
}

async function load() {
  const res = await safeFetch(
    `${process.env.API_URL}/pss/sets?api_key=${process.env.API_KEY}`,
  );
  if (!res?.ok) {
    await cancelBodies(res);
    return null;
  }
  const list = await safeJson(res);
  const fresh = publishedSlugs(list);
  // The list is not paged today. If that changes, a short list would hide
  // published sets, so say so.
  if (fresh && list.numberOfItems > fresh.size) {
    console.warn(
      `[publishedPssSets] The set list names ${fresh.size} of ${list.numberOfItems} sets`,
    );
  }
  return fresh;
}

function refresh() {
  lastTry = Date.now();
  pending = load()
    .catch(() => null)
    .then((fresh) => {
      if (fresh) slugs = fresh;
      else console.warn("[publishedPssSets] Could not read the set list");
      return slugs;
    })
    .finally(() => {
      pending = null;
    });
}

// The slugs of every published set, or null if the list has never been read.
// Each server process reads the list at most once a minute, failed reads
// included. Only a process with no list yet waits for the read: after that
// the last good list is returned at once and refreshed behind it, so a slow
// or failing list never holds up a page. Never rejects.
export async function getPublishedPssSlugs() {
  if (!pending && Date.now() - lastTry >= TTL_MS) refresh();
  return slugs ?? pending;
}

// For tests
export function resetPublishedPssSlugs() {
  slugs = null;
  lastTry = -Infinity;
  pending = null;
}
