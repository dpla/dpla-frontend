import {
  subjectOptions,
  timePeriodOptions,
} from "../constants/primarySourceSets.js";

// Subjects and time periods share a set's `about`. Each published term carries
// the vocabulary id it was made from as `identifier`, which is also dp.la's
// filter slug; a document published before identifiers existed falls back to
// the menu lists in constants/primarySourceSets.js, matched by name.

export const SUBJECT = "Subject";
export const TIME_PERIOD = "Time Period";

const KINDS = {
  [SUBJECT]: { param: "subject", options: subjectOptions },
  [TIME_PERIOD]: { param: "timePeriod", options: timePeriodOptions },
};
for (const kind of Object.values(KINDS)) {
  kind.all = kind.options[0].value;
  kind.known = kind.options.slice(1);
  kind.slugByName = new Map(kind.known.map((o) => [o.label, o.value]));
  kind.order = new Map(kind.known.map((o, i) => [o.value, i]));
}

export const termsOf = (set, kind) =>
  (Array.isArray(set?.about) ? set.about : []).filter(
    (term) => term?.disambiguatingDescription === kind,
  );

// The filter slug a term links to
export const termSlug = (term) =>
  term?.identifier ||
  KINDS[term?.disambiguatingDescription]?.slugByName.get(term?.name);

// The query a term's tag link sets
export const termQuery = (term) => ({
  [KINDS[term.disambiguatingDescription].param]: termSlug(term),
});

export const authorsOf = (doc) =>
  (Array.isArray(doc?.author) ? doc.author : []).filter((a) => a?.name);

// One kind's menu: "All …" first, then every term a listed set uses (and the
// one chosen, so the menu still shows it), in the constants' order, with
// terms it doesn't know at the end in alphabetical order
function menu(sets, kind, selected) {
  const { known, order } = KINDS[kind];
  const used = new Map();
  const chosen = known.find((o) => o.value === selected);
  if (chosen) used.set(chosen.value, chosen.label);
  for (const set of sets) {
    for (const term of termsOf(set, kind)) {
      const slug = termSlug(term);
      if (slug && !used.has(slug)) used.set(slug, term.name);
    }
  }
  const rank = (value) => order.get(value) ?? known.length;
  return [
    KINDS[kind].options[0],
    ...[...used]
      .map(([value, label]) => ({ value, label }))
      .sort(
        (a, b) =>
          rank(a.value) - rank(b.value) || a.label.localeCompare(b.label),
      ),
  ];
}

// The page's filters from its query, over every listed set: the subject and
// time-period menus, and the filters in use. A value no menu has, or an
// author no set credits, is ignored, so an old or mistyped link shows every
// set rather than none.
export function setFilters(sets, query = {}) {
  const menus = {};
  const active = {};
  for (const [kind, { param, all }] of Object.entries(KINDS)) {
    menus[param] = menu(sets, kind, query[param]);
    const value = query[param];
    if (value && value !== all && menus[param].some((o) => o.value === value)) {
      active[kind] = value;
    }
  }
  const author = query.author
    ? (sets.flatMap(authorsOf).find((a) => a.identifier === query.author) ??
      null)
    : null;
  return { menus, active, author };
}

// The sets matching the filters setFilters found
export const filterSets = (sets, { active, author }) =>
  sets.filter(
    (set) =>
      Object.entries(active).every(([kind, value]) =>
        termsOf(set, kind).some((term) => termSlug(term) === value),
      ) &&
      (!author ||
        authorsOf(set).some((a) => a.identifier === author.identifier)),
  );
