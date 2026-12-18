import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import parseLocalContexts from "./parseLocalContexts.js";
import { localContextsNotices } from "../constants/localContexts.js";

const URI_A =
  "https://sandbox.localcontextshub.org/projects/71d0464e-0dec-4ba1-a552-e32a8de28acc";
const URI_B =
  "https://localcontextshub.org/projects/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

// Builds a <dct:RightsLocalContexts> project container with nested notices.
const project = (uri, ...notices) =>
  `<dct:RightsLocalContexts rdf:resource="${uri}">${notices
    .map((n) => `<dct:lc_notice>${n}</dct:lc_notice>`)
    .join("")}</dct:RightsLocalContexts>`;

// Wraps the given Local Contexts XML in a minimal qualified-DC record.
const record = (localContextsXml) =>
  `<record><metadata><dc_qual:qualifieddc
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:dct="http://purl.org/dc/terms/">
    <dc:title>A record</dc:title>
    ${localContextsXml}
  </dc_qual:qualifieddc></metadata></record>`;

test("extracts a single project with a single nested notice", () => {
  const xml = record(project(URI_A, "attribution_incomplete"));
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["attribution_incomplete"] },
  ]);
});

test("keeps multiple notices nested in one project, in document order", () => {
  const xml = record(
    project(URI_A, "traditional_knowledge", "attribution_incomplete")
  );
  assert.deepEqual(parseLocalContexts(xml)[0].notices, [
    "traditional_knowledge",
    "attribution_incomplete",
  ]);
});

test("returns one group per project when an item has several projects", () => {
  const xml = record(
    project(URI_A, "attribution_incomplete") +
      project(URI_B, "open_to_collaborate")
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["attribution_incomplete"] },
    { projectUri: URI_B, notices: ["open_to_collaborate"] },
  ]);
});

test("a notice shared across two projects appears under each project", () => {
  const xml = record(
    project(URI_A, "traditional_knowledge") +
      project(URI_B, "traditional_knowledge")
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["traditional_knowledge"] },
    { projectUri: URI_B, notices: ["traditional_knowledge"] },
  ]);
});

test("merges repeated containers for the same project URI", () => {
  const xml = record(
    project(URI_A, "traditional_knowledge") +
      project(URI_A, "attribution_incomplete")
  );
  assert.deepEqual(parseLocalContexts(xml), [
    {
      projectUri: URI_A,
      notices: ["traditional_knowledge", "attribution_incomplete"],
    },
  ]);
});

test("drops notice codes that are not in the closed vocabulary", () => {
  const xml = record(
    project(URI_A, "not_a_real_notice", "open_to_collaborate")
  );
  assert.deepEqual(parseLocalContexts(xml)[0].notices, ["open_to_collaborate"]);
});

test("excludes a project whose notices are all invalid, keeping valid siblings", () => {
  const xml = record(
    project(URI_A, "bogus") + project(URI_B, "biocultural")
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_B, notices: ["biocultural"] },
  ]);
});

test("excludes a project with no notices", () => {
  const xml = record(project(URI_A));
  assert.deepEqual(parseLocalContexts(xml), []);
});

test("collapses duplicate notice codes within a project", () => {
  const xml = record(project(URI_A, "biocultural", "biocultural"));
  assert.deepEqual(parseLocalContexts(xml)[0].notices, ["biocultural"]);
});

test("accepts both the sandbox and production LC Hub hosts", () => {
  assert.equal(
    parseLocalContexts(record(project(URI_A, "traditional_knowledge")))[0]
      .projectUri,
    URI_A
  );
  assert.equal(
    parseLocalContexts(record(project(URI_B, "traditional_knowledge")))[0]
      .projectUri,
    URI_B
  );
});

test("rejects a project URI on an unrelated or unsafe host", () => {
  for (const badUri of [
    "https://evil.example.com/projects/abc",
    "javascript:alert(1)",
    "localcontextshub.org/projects/abc", // no protocol
  ]) {
    assert.deepEqual(
      parseLocalContexts(record(project(badUri, "traditional_knowledge"))),
      [],
      `should reject ${badUri}`
    );
  }
});

test("reads the project URI from a bare resource attribute too", () => {
  const xml = record(
    `<dct:RightsLocalContexts resource="${URI_A}"><dct:lc_notice>biocultural</dct:lc_notice></dct:RightsLocalContexts>`
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["biocultural"] },
  ]);
});

test("ignores a lookalike attribute like data-resource", () => {
  const xml = record(
    `<dct:RightsLocalContexts data-resource="https://localcontextshub.org/projects/decoy" rdf:resource="${URI_A}"><dct:lc_notice>biocultural</dct:lc_notice></dct:RightsLocalContexts>`
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["biocultural"] },
  ]);
});

test("ignores a resource token inside another attribute's value", () => {
  const xml = record(
    `<dct:RightsLocalContexts note=' resource="https://localcontextshub.org/projects/decoy"' rdf:resource="${URI_A}"><dct:lc_notice>biocultural</dct:lc_notice></dct:RightsLocalContexts>`
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["biocultural"] },
  ]);
});

test("tolerates other attributes on the container and notice elements", () => {
  const xml = record(
    `<dct:RightsLocalContexts xmlns:rdf="x" rdf:resource="${URI_A}"><dct:lc_notice xml:lang="en">open_to_collaborate</dct:lc_notice></dct:RightsLocalContexts>`
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["open_to_collaborate"] },
  ]);
});

test("trims whitespace around the URI and codes", () => {
  const xml = record(
    `<dct:RightsLocalContexts rdf:resource="${URI_A}">
       <dct:lc_notice>  biocultural  </dct:lc_notice>
     </dct:RightsLocalContexts>`
  );
  assert.deepEqual(parseLocalContexts(xml), [
    { projectUri: URI_A, notices: ["biocultural"] },
  ]);
});

test("decodes numeric character references in notice codes", () => {
  // &#95; (decimal) and &#x5f; (hex) both decode to "_".
  const xml = record(
    project(URI_A, "traditional&#95;knowledge", "open&#x5f;to&#x5f;collaborate")
  );
  assert.deepEqual(parseLocalContexts(xml)[0].notices, [
    "traditional_knowledge",
    "open_to_collaborate",
  ]);
});

test("accepts the item.originalRecord object shape as well as a raw string", () => {
  const xml = record(project(URI_A, "traditional_knowledge"));
  assert.deepEqual(
    parseLocalContexts({ stringValue: xml }),
    parseLocalContexts(xml)
  );
});

test("returns an empty array for empty, nullish, or malformed input", () => {
  assert.deepEqual(parseLocalContexts(null), []);
  assert.deepEqual(parseLocalContexts(undefined), []);
  assert.deepEqual(parseLocalContexts(""), []);
  assert.deepEqual(parseLocalContexts({}), []);
  assert.deepEqual(parseLocalContexts("<record></record>"), []);
});

test("every notice in the vocabulary has a name, description, and an icon file that exists", () => {
  const publicDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "public"
  );
  const codes = Object.keys(localContextsNotices);
  assert.ok(codes.length === 4, "expected exactly four notice types");
  for (const code of codes) {
    const notice = localContextsNotices[code];
    assert.ok(notice.name, `${code} has a name`);
    assert.ok(notice.description, `${code} has a description`);
    assert.ok(
      notice.icon.startsWith("/static/images/localcontexts/"),
      `${code} icon is a local asset path`
    );
    assert.ok(
      existsSync(path.join(publicDir, notice.icon)),
      `${code} icon file exists at public${notice.icon}`
    );
  }
});
