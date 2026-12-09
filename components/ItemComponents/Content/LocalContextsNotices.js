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
 * Renders nothing unless at least one Project has a valid Hub URI AND at least
 * one notice that validates against the closed vocabulary. An item may be
 * associated with multiple Projects, each with multiple notices, so the field
 * renders one block per Project — that Project's notices (icon + name +
 * description) followed by a link to that Project on the Local Contexts Hub.
 */
function LocalContextsNotices({ item }) {
  if (siteId() !== "wisconsin") return null;

  const projects = parseLocalContexts(item?.originalRecord);
  if (projects.length === 0) return null;

  return (
    <ItemTermValuePair heading="Local Contexts">
      {projects.map(({ projectUri, notices }) => (
        <div key={projectUri} className={css.lcProject}>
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
        </div>
      ))}
    </ItemTermValuePair>
  );
}

export default LocalContextsNotices;
