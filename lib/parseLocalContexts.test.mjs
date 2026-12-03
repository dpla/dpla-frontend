import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import parseLocalContexts from "./parseLocalContexts.js";
import { localContextsNotices } from "../constants/localContexts.js";

const PROJECT_URI =
  "https://sandbox.localcontextshub.org/projects/71d0464e-0dec-4ba1-a552-e32a8de28acc";

// Builds a qualified-DC record with the given Local Contexts XML spliced in.
const record = (localContextsXml) =>
  `<record><metadata><dc_qual:qualifieddc
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:dct="http://purl.org/dc/terms/">
    <dc:title>A record</dc:title>
    ${localContextsXml}
  </dc_qual:qualifieddc></metadata></record>`;

test("extracts the project URI and a single valid notice", () => {
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice>attribution_incomplete</dct:lc_notice>`
  );
  assert.deepEqual(parseLocalContexts(xml), {
    projectUri: PROJECT_URI,
    notices: ["attribution_incomplete"],
  });
});

test("handles multiple notices in document order (multivalue)", () => {
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice>traditional_knowledge</dct:lc_notice>
     <dct:lc_notice>attribution_incomplete</dct:lc_notice>`
  );
  assert.deepEqual(parseLocalContexts(xml).notices, [
    "traditional_knowledge",
    "attribution_incomplete",
  ]);
});

test("drops notice codes that are not in the closed vocabulary", () => {
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice>not_a_real_notice</dct:lc_notice>
     <dct:lc_notice>open_to_collaborate</dct:lc_notice>`
  );
  assert.deepEqual(parseLocalContexts(xml).notices, ["open_to_collaborate"]);
});

test("returns null when a URI is present but no notice validates", () => {
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice>bogus</dct:lc_notice>`
  );
  assert.equal(parseLocalContexts(xml), null);
});

test("returns null when the project URI is missing", () => {
  const xml = record(`<dct:lc_notice>open_to_collaborate</dct:lc_notice>`);
  assert.equal(parseLocalContexts(xml), null);
});

test("returns null when there are no notices", () => {
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>`
  );
  assert.equal(parseLocalContexts(xml), null);
});

test("collapses duplicate notice codes, preserving order", () => {
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice>biocultural</dct:lc_notice>
     <dct:lc_notice>biocultural</dct:lc_notice>`
  );
  assert.deepEqual(parseLocalContexts(xml).notices, ["biocultural"]);
});

test("accepts both the sandbox and production LC Hub hosts", () => {
  const prodUri =
    "https://localcontextshub.org/projects/71d0464e-0dec-4ba1-a552-e32a8de28acc";
  const xml = record(
    `<dct:RightsLocalContexts>${prodUri}</dct:RightsLocalContexts>
     <dct:lc_notice>traditional_knowledge</dct:lc_notice>`
  );
  assert.equal(parseLocalContexts(xml).projectUri, prodUri);
});

test("rejects a project URI on an unrelated or unsafe host", () => {
  for (const badUri of [
    "https://evil.example.com/projects/abc",
    "javascript:alert(1)",
    "localcontextshub.org/projects/abc", // no protocol
  ]) {
    const xml = record(
      `<dct:RightsLocalContexts>${badUri}</dct:RightsLocalContexts>
       <dct:lc_notice>traditional_knowledge</dct:lc_notice>`
    );
    assert.equal(parseLocalContexts(xml), null, `should reject ${badUri}`);
  }
});

test("tolerates attributes on the Local Contexts elements", () => {
  const xml = record(
    `<dct:RightsLocalContexts rdf:resource="x">${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice xml:lang="en">open_to_collaborate</dct:lc_notice>`
  );
  assert.deepEqual(parseLocalContexts(xml), {
    projectUri: PROJECT_URI,
    notices: ["open_to_collaborate"],
  });
});

test("trims surrounding whitespace from the URI and codes", () => {
  const xml = record(
    `<dct:RightsLocalContexts>
        ${PROJECT_URI}
     </dct:RightsLocalContexts>
     <dct:lc_notice>  biocultural  </dct:lc_notice>`
  );
  assert.deepEqual(parseLocalContexts(xml), {
    projectUri: PROJECT_URI,
    notices: ["biocultural"],
  });
});

test("decodes numeric character references in notice codes", () => {
  // &#95; (decimal) and &#x5f; (hex) both decode to "_".
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice>traditional&#95;knowledge</dct:lc_notice>
     <dct:lc_notice>open&#x5f;to&#x5f;collaborate</dct:lc_notice>`
  );
  assert.deepEqual(parseLocalContexts(xml).notices, [
    "traditional_knowledge",
    "open_to_collaborate",
  ]);
});

test("ignores Local Contexts elements that appear only inside an XML comment", () => {
  const xml = record(
    `<!--
       <dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
       <dct:lc_notice>traditional_knowledge</dct:lc_notice>
     -->`
  );
  assert.equal(parseLocalContexts(xml), null);
});

test("accepts the item.originalRecord object shape as well as a raw string", () => {
  const xml = record(
    `<dct:RightsLocalContexts>${PROJECT_URI}</dct:RightsLocalContexts>
     <dct:lc_notice>traditional_knowledge</dct:lc_notice>`
  );
  const fromObject = parseLocalContexts({ stringValue: xml });
  assert.deepEqual(fromObject, parseLocalContexts(xml));
});

test("returns null for empty, nullish, or malformed input", () => {
  assert.equal(parseLocalContexts(null), null);
  assert.equal(parseLocalContexts(undefined), null);
  assert.equal(parseLocalContexts(""), null);
  assert.equal(parseLocalContexts({}), null);
  assert.equal(parseLocalContexts("<record></record>"), null);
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
