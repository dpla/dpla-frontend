// Local Contexts (Traditional Knowledge / cultural-rights) Notices.
//
// This table is the source of truth for the closed, four-value notice
// vocabulary used by the Recollection Wisconsin (RW) local build. Notices are
// parsed at display time from the verbatim source XML in
// `item.originalRecord.stringValue` (see lib/parseLocalContexts.js) — there is
// NO ingestion/mapping/data-model change backing this feature.
//
// Any `<dct:lc_notice>` value that is not a key in this table is bad data and
// is excluded. Icon assets are stored locally under
// public/static/images/localcontexts/ and referenced by their public path.
//
// Reference: https://localcontexts.org/notices/

export const localContextsNotices = {
  traditional_knowledge: {
    name: "Traditional Knowledge (TK) Notice",
    icon: "/static/images/localcontexts/tk-notice.svg",
    description:
      "The TK (Traditional Knowledge) Notice is a visible notification that there are accompanying cultural rights and responsibilities that need further attention for any future sharing and use of this material. The TK Notice may indicate that TK Labels are in development and their implementation is being negotiated.",
  },
  biocultural: {
    name: "Biocultural (BC) Notice",
    icon: "/static/images/localcontexts/bc-notice.svg",
    description:
      "The BC (Biocultural) Notice is a visible notification that there are accompanying cultural rights and responsibilities that need further attention for any future sharing and use of this material or data. The BC Notice recognizes the rights of Indigenous Peoples to permission the use of information, collections, data and digital sequence information (DSI) generated from the biodiversity or genetic resources associated with traditional lands, waters, and territories. The BC Notice may indicate that BC Labels are in development and their implementation is being negotiated.",
  },
  attribution_incomplete: {
    name: "Attribution Incomplete Notice",
    icon: "/static/images/localcontexts/ci-attribution-incomplete.svg",
    description:
      "Collections and items in our institution have incomplete, inaccurate, and/or missing attribution. We are using this notice to clearly identify this material so that it can be updated, or corrected by communities of origin. Our institution is committed to collaboration and partnerships to address this problem of incorrect or missing attribution.",
  },
  open_to_collaborate: {
    name: "Open to Collaborate Notice",
    icon: "/static/images/localcontexts/ci-open-to-collaborate.svg",
    description:
      "Our institution is committed to the development of new modes of collaboration, engagement, and partnership with Indigenous peoples for the care and stewardship of past and future heritage collections.",
  },
};
