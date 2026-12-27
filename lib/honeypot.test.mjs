import { test } from "node:test";
import assert from "node:assert/strict";

import { isHoneypotTripped } from "./honeypot.js";

test("isHoneypotTripped is true when the checkbox was checked", () => {
  assert.equal(isHoneypotTripped({ i_prefer_usps_mail: "1" }), true);
});

test("isHoneypotTripped is false when the field is unchecked or missing", () => {
  assert.equal(isHoneypotTripped({ i_prefer_usps_mail: "" }), false);
  assert.equal(isHoneypotTripped({ email: "person@example.org" }), false);
  assert.equal(isHoneypotTripped({}), false);
  assert.equal(isHoneypotTripped(null), false);
  assert.equal(isHoneypotTripped(undefined), false);
});

test("isHoneypotTripped ignores the old miel key", () => {
  assert.equal(isHoneypotTripped({ miel: "1" }), false);
  assert.equal(isHoneypotTripped({ miel: "1", i_prefer_usps_mail: "" }), false);
});
