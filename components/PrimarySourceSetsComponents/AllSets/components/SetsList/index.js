import React from "react";
import Link from "next/link";
import { useRouter } from "next/router";

import InlineMarkdown from "components/shared/InlineMarkdown";

import { extractSourceSetSlug } from "lib";

import css from "./SetsList.module.css";
import utils from "stylesheets/utils.module.css";
import { SUBJECT, TIME_PERIOD, termsOf, termQuery } from "lib/pssTerms";

function SetsList({ sets }) {
  const router = useRouter();
  if (!Array.isArray(sets?.itemListElement)) return null;
  return (
    <div className={`${css.setsWrapper} ${utils.siteMaxWidth}`}>
      <ul className={utils.row}>
        {sets.itemListElement.map((set) => (
          <li
            className={`${css.itemWrapper} ${utils.colXs6} ${utils.colMd4}`}
            key={set.name}
          >
            <div className={css.item}>
              <Link
                href={`/primary-source-sets/${extractSourceSetSlug(set["@id"])}`}
              >
                <img
                  alt=""
                  src={set.repImageUrl || set.thumbnailUrl}
                  className={css.image}
                />
              </Link>
              <div className={css.itemContent}>
                <Link
                  href={`/primary-source-sets/${extractSourceSetSlug(set["@id"])}`}
                  className={`${css.title} ${utils.hoverUnderline}`}
                  title={set.name}
                >
                  <InlineMarkdown>{set.name}</InlineMarkdown>
                </Link>
                <ul className={css.timePeriod}>
                  {termsOf(set, TIME_PERIOD).map((tag, i, tags) => (
                    <li className={css.tag} key={`${tag}—${i}`}>
                      <Link
                        href={{
                          pathname: "/primary-source-sets",
                          query: { ...router.query, ...termQuery(tag) },
                        }}
                        className="hover-underline"
                        title={tag.name}
                      >
                        {tag.name}
                      </Link>
                      {i < tags.length - 1 && <span>, </span>}
                    </li>
                  ))}
                </ul>
                <ul className={css.tags}>
                  {termsOf(set, SUBJECT).map((tag, i, tags) => (
                    <li key={tag.name} className={css.tag}>
                      <Link
                        href={{
                          pathname: "/primary-source-sets",
                          query: { ...router.query, ...termQuery(tag) },
                        }}
                        className="hover-underline"
                        title={tag.name}
                      >
                        {tag.name}
                      </Link>
                      {i < tags.length - 1 && <span>, </span>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default SetsList;
