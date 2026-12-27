// Public unauthenticated POST. The handler parses its own body: Next's built-in
// body parser runs before the handler and reports a malformed body as a framework
// error instead of this route's 400. Reading the stream here also keeps the 8kb
// cap and lets a rate-limited request be refused before anything is buffered.
export const config = { api: { bodyParser: false } };

const MAX_URL_LENGTH = 2048;
const MAX_PROVIDER_LENGTH = 256;
const MAX_SOURCE_URL_LENGTH = 2048;
const MAX_PAGE_URL_LENGTH = 2048;
const MAX_ERROR_TYPE_LENGTH = 64;
const MAX_BODY_BYTES = 8192;
const WINDOW_MS = 60_000; // 1 minute window for rate limiting
const LIMIT = 60; // Rate limit: Max requests per window
const ipWindows = new Map(); // ip -> { count, windowStart }

// Read the request body up to MAX_BODY_BYTES, or null when it is larger. A
// declared Content-Length over the cap is refused without reading the stream.
async function readBody(req) {
  const declaredLength = Number(req.headers["content-length"]);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return null;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Rate limiting to prevent excessive logging
function isRateLimited(ip) {
  const now = Date.now();
  const entry = ipWindows.get(ip);
  if (!entry || now - entry.windowStart >= WINDOW_MS) {
    // Evict expired entries when opening a new window,
    // keeping the Map from growing unboundedly
    for (const [key, val] of ipWindows) {
      if (now - val.windowStart >= WINDOW_MS) ipWindows.delete(key);
    }
    ipWindows.set(ip, { count: 1, windowStart: now });
    return false;
  }
  if (entry.count >= LIMIT) return true;
  entry.count++;
  return false;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).end();
    return;
  }

  const ip =
    (req.headers["x-forwarded-for"] || "").split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  if (isRateLimited(ip)) {
    res.status(429).end();
    return;
  }

  let rawBody;
  try {
    rawBody = await readBody(req);
  } catch {
    // Client disconnected or the request stream broke mid-body.
    res.status(400).end();
    return;
  }
  if (rawBody === null) {
    res.status(413).end();
    return;
  }

  let body;
  try {
    body = JSON.parse(rawBody.toString("utf8"));
  } catch {
    res.status(400).end();
    return;
  }

  const url =
    typeof body?.url === "string"
      ? body.url.slice(0, MAX_URL_LENGTH)
      : "";
  const provider =
    typeof body?.provider === "string"
      ? body.provider.slice(0, MAX_PROVIDER_LENGTH)
      : "";
  const sourceUrl =
    typeof body?.sourceUrl === "string"
      ? body.sourceUrl.slice(0, MAX_SOURCE_URL_LENGTH)
      : "";
  const pageUrl =
    typeof body?.pageUrl === "string"
      ? body.pageUrl.slice(0, MAX_PAGE_URL_LENGTH)
      : "";
  const errorType =
    typeof body?.errorType === "string"
      ? body.errorType.slice(0, MAX_ERROR_TYPE_LENGTH)
      : "unknown";

  if (!url) {
    res.status(400).end();
    return;
  }

  // Strip query strings and hashes before logging
  const redactedUrl = url.split(/[?#]/)[0];
  const redactedSourceUrl = sourceUrl ? sourceUrl.split(/[?#]/)[0] : "";
  const redactedPageUrl = pageUrl ? pageUrl.split(/[?#]/)[0] : "";

  console.log(
    JSON.stringify({
      event: "thumbnail_error",
      url: redactedUrl,
      provider,
      sourceUrl: redactedSourceUrl,
      pageUrl: redactedPageUrl,
      errorType,
    })
  );
  res.status(204).end();
}
