import React from "react";

import ItemTermValuePair from "./ItemTermValuePair";

import { parseLocalContexts } from "lib";
import siteId from "lib/siteId";
import { localContextsNotices } from "constants/localContexts";

import css from "./Content.module.css";
import utils from "stylesheets/utils.module.css";

/**
 * Local Contexts (Traditional Knowledge / cultural-rights) Notices.
 *
 * "C1′" prototype for the DPLA / Local Contexts / Recollection Wisconsin grant.
 * Notices are parsed at display time from the verbatim source XML in
 * `item.originalRecord` — no ingestion/mapping change backs this. The feature is
 * scoped to the Recollection Wisconsin local build only (NEXT_PUBLIC_SITE_ENV=
 * local + NEXT_PUBLIC_LOCAL_ID=wisconsin, i.e. siteId() === "wisconsin").
 *
 * Renders nothing unless BOTH a valid project URI AND at least one notice that
 * validates against the closed vocabulary are present. Unlike rights statements,
 * notices are multivalue: every valid notice is rendered, followed by a single
 * link to the project on the Local Contexts Hub.
 */
function LocalContextsNotices({ item }) {
  if (siteId() !== "wisconsin") return null;

  const localContexts = parseLocalContexts(item?.originalRecord);
  if (!localContexts) return null;

  const { projectUri, notices } = localContexts;

  return (
    <ItemTermValuePair heading="Local Contexts">
      {notices.map((code) => {
        const notice = localContextsNotices[code];
        return (
          <div key={code} className={css.lcNotice}>
            <div className={css.lcNoticeHeading}>
              <img
                className={css.lcNoticeIcon}
                src={notice.icon}
                alt=""
                aria-hidden="true"
                width="40"
                height="40"
              />
              <span className={css.lcNoticeName}>{notice.name}</span>
            </div>
            <p className={css.lcNoticeDescription}>{notice.description}</p>
          </div>
        );
      })}
      <a
        href={projectUri}
        rel="noopener noreferrer"
        target="_blank"
        className={`${utils.link} external`}
      >
        View this project on the Local Contexts Hub ↗
      </a>
    </ItemTermValuePair>
  );
}

export default LocalContextsNotices;
