import React from "react";
import ExpandableText from "components/PrimarySourceSetsComponents/ExpandableText";
import PssMarkdown from "components/PrimarySourceSetsComponents/PssMarkdown";
import InlineMarkdown from "components/shared/InlineMarkdown";

import CiteButton from "components/shared/CiteButton";

import { GOOGLE_CLASSROOMS_SHARE_URL } from "constants/site";

import css from "./SourceSetInfo.module.css";
import utils from "stylesheets/utils.module.css";
import { SUBJECT, TIME_PERIOD, authorsOf, termsOf, termQuery } from "lib/pssTerms";
import AuthorCredit from "components/PrimarySourceSetsComponents/AuthorCredit";
import Link from "next/link";

import GoogleClassroom from "components/svg/GoogleClassroom";

class SourceSetInfo extends React.Component {
  state = { href: "" };

  componentDidMount() {
    this.setState({ href: window.location.href });
  }

  render() {
    const { set, currentFullUrl } = this.props;
    if (!set) return null;
    const authorList = Array.isArray(set.author)
      ? set.author.map((author) => author.name)
      : [];
    return (
      <div id="main" role="main" className={css.wrapper} data-cy={"pss-main"}>
        <div className={`${css.sourceSetInfo} ${utils.container}`}>
          <div className={`${css.removeScroll} ${utils.row}`}>
            <div
              className={`${css.removeScroll} ${utils.colXs12} ${utils.colMd8}`}
            >
              <div className={css.banner}>
                <div
                  className={css.bannerImage}
                  style={{
                    backgroundImage: `url(${set.repImageUrl || set.thumbnailUrl})`,
                    backgroundPosition: "50% 25%",
                  }}
                />
                <div className={css.bannerTextWrapper}>
                  <h1 className={css.bannerTitle}>
                    <InlineMarkdown>
                      {set.name}
                    </InlineMarkdown>
                  </h1>
                </div>
              </div>
              <ExpandableText
                className={css.description}
                collapsedClassName={css.collapsed}
                moreLabel="Show full overview"
              >
                <PssMarkdown>
                  {Array.isArray(set.hasPart) && set.hasPart.find((item) => item.name === "Overview")?.text}
                </PssMarkdown>
              </ExpandableText>
            </div>
            <div
              className={`${css.removeScroll} ${utils.colXs12} ${utils.colMd4}`}
            >
              <div className={css.sidebar}>
                <div className={css.metadata}>
                  <div className={css.metadatum}>
                    <h2 className={css.metadataHeader}>Created By</h2>
                    <ul>
                      {authorsOf(set).map((author) => (
                        <li key={author.name}>
                          <AuthorCredit author={author} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className={css.metadatum}>
                    <h2 className={css.metadataHeader}>Time Period</h2>
                    <ul>
                      {termsOf(set, TIME_PERIOD).map((period) => (
                        <li key={period.name}>
                          <Link
                            href={{
                              pathname: "/primary-source-sets",
                              query: termQuery(period),
                            }}
                            className={`${utils.link} ${css.link}`}
                          >
                            <InlineMarkdown>
                              {period.name}
                            </InlineMarkdown>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className={css.metadatum}>
                    <h2 className={css.metadataHeader}>Subjects</h2>
                    <ul>
                      {termsOf(set, SUBJECT).map((subject) => (
                        <li key={subject.name}>
                          <Link
                            href={{
                              pathname: "/primary-source-sets",
                              query: termQuery(subject),
                            }}
                            className={`${utils.link} ${css.link}`}
                          >
                            <InlineMarkdown>
                              {subject.name}
                            </InlineMarkdown>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className={css.citeButton}>
                  <CiteButton
                    creator={authorList}
                    displayDate={set.dateCreated ? new Date(set.dateCreated).getUTCFullYear() : null}
                    sourceUrl={currentFullUrl}
                    className={css.citeButton}
                    toCiteText="set"
                    title={set.name.replace(/\*/g, "")}
                  />
                </div>
                {this.state.href !== "" && (
                  <div className={css.tools}>
                    <div className={css.toolLinkAndIcon}>
                      <GoogleClassroom className={css.toolIcon} />
                      <a
                        href={`${GOOGLE_CLASSROOMS_SHARE_URL}?url=${this.state.href
                          .replace("teaching-guide", "")
                          .replace("additional-resources", "")}`}
                        className={css.toolLink}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        Share to Google Classroom
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}

export default SourceSetInfo;
