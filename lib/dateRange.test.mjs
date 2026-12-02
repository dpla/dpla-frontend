import { test } from "node:test";
import assert from "node:assert/strict";

import {
  dateRangeStart,
  dateRangeEnd,
  isDateRangeReversed,
} from "./dateRange.js";

test("a year covers January 1 through December 31", () => {
  assert.equal(dateRangeStart("1900"), "1900-01-01");
  assert.equal(dateRangeEnd("1910"), "1910-12-31");
});

test("a year and month covers the whole month", () => {
  assert.equal(dateRangeStart("1936-07"), "1936-07-01");
  assert.equal(dateRangeEnd("1936-07"), "1936-07-31");
  assert.equal(dateRangeEnd("1936-04"), "1936-04-30");
});

test("February ends on the 29th only in leap years", () => {
  assert.equal(dateRangeEnd("1936-02"), "1936-02-29");
  assert.equal(dateRangeEnd("1937-02"), "1937-02-28");
  assert.equal(dateRangeEnd("1900-02"), "1900-02-28");
  assert.equal(dateRangeEnd("2000-02"), "2000-02-29");
});

test("a full date is its own start and end", () => {
  assert.equal(dateRangeStart("1910-06-15"), "1910-06-15");
  assert.equal(dateRangeEnd("1910-06-15"), "1910-06-15");
});

test("short years and surrounding whitespace are accepted", () => {
  assert.equal(dateRangeStart("900"), "0900-01-01");
  assert.equal(dateRangeEnd(" 1910 "), "1910-12-31");
});

test("invalid input is rejected", () => {
  const invalid = [
    "",
    "abc",
    "12345",
    "1900-1",
    "1900-13",
    "1900-04-31",
    "1937-02-29",
    undefined,
  ];
  for (const value of invalid) {
    assert.equal(dateRangeStart(value), null, String(value));
    assert.equal(dateRangeEnd(value), null, String(value));
  }
});

test("a range is reversed when it starts after it ends", () => {
  assert.equal(isDateRangeReversed("1910", "1900"), true);
  assert.equal(isDateRangeReversed("1936-06", "1936-02"), true);
});

test("a range that covers at least one day is not reversed", () => {
  assert.equal(isDateRangeReversed("1900", "1900"), false);
  assert.equal(isDateRangeReversed("1936", "1936-02"), false);
});

test("a range with a missing or invalid bound is not reversed", () => {
  assert.equal(isDateRangeReversed("1910", ""), false);
  assert.equal(isDateRangeReversed("1910", "abc"), false);
});
