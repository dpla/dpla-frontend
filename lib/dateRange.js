// Match YYYY, YYYY-MM or YYYY-MM-DD.
// Allow shorter years for existing year-only links.
const DATE_PATTERN = /^(\d{1,4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

const isLeapYear = (year) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const daysInMonth = (year, month) => {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
};

// Returns { year, month, day }
// Month and day are null when omitted
const parseDateBound = (value) => {
  if (typeof value !== "string") {
    return null;
  }
  const match = DATE_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = match[2] === undefined ? null : Number(match[2]);
  const day = match[3] === undefined ? null : Number(match[3]);

  if (month !== null && (month < 1 || month > 12)) {
    return null;
  }
  if (day !== null && (day < 1 || day > daysInMonth(year, month))) {
    return null;
  }
  return { year, month, day };
};

const toIsoDate = (year, month, day) => {
  const yearString = String(year).padStart(4, "0");
  const monthString = String(month).padStart(2, "0");
  const dayString = String(day).padStart(2, "0");
  return `${yearString}-${monthString}-${dayString}`;
};

// First day of the given year, month or day
// Returns as YYYY-MM-DD
export const dateRangeStart = (value) => {
  const date = parseDateBound(value);
  if (!date) {
    return null;
  }
  return toIsoDate(date.year, date.month ?? 1, date.day ?? 1);
};

// Last day of the given year, month or day
// Returns as YYYY-MM-DD
export const dateRangeEnd = (value) => {
  const date = parseDateBound(value);
  if (!date) {
    return null;
  }
  const month = date.month ?? 12;
  const day = date.day ?? daysInMonth(date.year, month);
  return toIsoDate(date.year, month, day);
};

// Whether "after" starts later than "before" ends
export const isDateRangeReversed = (after, before) => {
  const start = dateRangeStart(after);
  const end = dateRangeEnd(before);
  if (!start || !end) {
    return false;
  }
  return start > end;
};
