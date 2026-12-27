import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";

import handler, { config } from "../pages/api/thumbnail-error.js";

// Each request gets its own forwarded-for address so the module-level rate
// limiter never carries state from one test to another.
let nextIp = 1;

function makeRequest({ body, method = "POST", headers = {}, stream } = {}) {
  const req =
    stream ??
    Readable.from(body === undefined ? [] : [Buffer.from(body)], {
      objectMode: false,
    });
  req.method = method;
  req.headers = {
    "content-type": "application/json",
    "x-forwarded-for": `198.51.100.${nextIp++}`,
    ...headers,
  };
  req.socket = { remoteAddress: "127.0.0.1" };
  return req;
}

function makeResponse() {
  return {
    statusCode: null,
    headers: {},
    body: undefined,
    ended: false,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    end(body) {
      this.body = body;
      this.ended = true;
      return this;
    },
  };
}

async function callRoute(options) {
  const req = makeRequest(options);
  const res = makeResponse();
  await handler(req, res);
  return res;
}

// A Readable that records whether the handler ever pulled a chunk from it.
function unreadStream() {
  const tracker = { read: false };
  tracker.stream = new Readable({
    read() {
      tracker.read = true;
      this.push(null);
    },
  });
  return tracker;
}

test("disables Next's body parser so malformed JSON reaches the handler", () => {
  assert.equal(config.api.bodyParser, false);
});

test("parses a valid JSON body, logs the redacted event and returns 204", async (t) => {
  const logged = [];
  t.mock.method(console, "log", (...args) => logged.push(args.join(" ")));

  const res = await callRoute({
    body: JSON.stringify({
      url: "https://example.org/image.jpg?token=secret#frag",
      provider: "dp.la",
      sourceUrl: "https://source.example/record/1?x=y",
      pageUrl: "https://dp.la/item/abc#top",
      errorType: "decode",
    }),
  });

  assert.equal(res.statusCode, 204);
  assert.equal(res.ended, true);
  assert.equal(logged.length, 1);
  assert.deepEqual(JSON.parse(logged[0]), {
    event: "thumbnail_error",
    url: "https://example.org/image.jpg",
    provider: "dp.la",
    sourceUrl: "https://source.example/record/1",
    pageUrl: "https://dp.la/item/abc",
    errorType: "decode",
  });
});

test("returns 400 for a malformed JSON body instead of throwing", async () => {
  const res = await callRoute({ body: "{not json" });
  assert.equal(res.statusCode, 400);
  assert.equal(res.ended, true);
});

test("returns 400 when the JSON body has no usable url", async () => {
  const res = await callRoute({ body: JSON.stringify({ provider: "dp.la" }) });
  assert.equal(res.statusCode, 400);
});

test("returns 400 when the request stream errors mid-body", async () => {
  const stream = new Readable({
    read() {
      this.destroy(new Error("aborted"));
    },
  });
  const res = await callRoute({ stream });
  assert.equal(res.statusCode, 400);
});

test("accepts a JSON body of exactly 8192 bytes", async () => {
  const prefix = '{"url":"https://example.org/';
  const suffix = '"}';
  const body =
    prefix + "a".repeat(8192 - prefix.length - suffix.length) + suffix;
  assert.equal(Buffer.byteLength(body, "utf8"), 8192);

  const res = await callRoute({ body });
  assert.equal(res.statusCode, 204);
});

test("returns 413 when the streamed body exceeds 8192 bytes", async () => {
  const prefix = '{"url":"https://example.org/';
  const suffix = '"}';
  const body =
    prefix + "a".repeat(8193 - prefix.length - suffix.length) + suffix;
  assert.equal(Buffer.byteLength(body, "utf8"), 8193);

  const res = await callRoute({ body });
  assert.equal(res.statusCode, 413);
});

test("returns 413 when several chunks add up past 8192 bytes", async () => {
  const body = `{"url":"https://example.org/${"a".repeat(9000)}"}`;
  const chunks = [];
  for (let i = 0; i < body.length; i += 1000) {
    chunks.push(Buffer.from(body.slice(i, i + 1000)));
  }
  assert.ok(chunks.length > 8 && chunks.every((c) => c.length <= 1000));

  const res = await callRoute({
    stream: Readable.from(chunks, { objectMode: false }),
  });
  assert.equal(res.statusCode, 413);
});

test("returns 413 without reading the body when Content-Length exceeds 8192 bytes", async () => {
  const tracker = unreadStream();
  const res = await callRoute({
    stream: tracker.stream,
    headers: { "content-length": "8193" },
  });
  assert.equal(res.statusCode, 413);
  assert.equal(tracker.read, false);
});

test("rejects non-POST methods without reading the body", async () => {
  const tracker = unreadStream();
  const res = await callRoute({ method: "GET", stream: tracker.stream });
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, "POST");
  assert.equal(tracker.read, false);
});

test("rate-limits a repeated address before reading its body", async (t) => {
  t.mock.method(console, "log", () => {});
  const headers = { "x-forwarded-for": "203.0.113.7" };

  for (let i = 0; i < 60; i++) {
    const res = await callRoute({
      body: JSON.stringify({ url: "https://example.org/image.jpg" }),
      headers,
    });
    assert.equal(res.statusCode, 204);
  }

  const tracker = unreadStream();
  const res = await callRoute({ stream: tracker.stream, headers });
  assert.equal(res.statusCode, 429);
  assert.equal(tracker.read, false);
});
