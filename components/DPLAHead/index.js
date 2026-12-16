import React from "react";
import Head from "next/head";

import { getMetaPageTitle, getCurrentFullUrl } from "lib";
import { toPlainText, truncateAtWord } from "lib/plainText";

import { LOCALS } from "constants/local";

// Caps any one part of a title (a long search query or item title). Parts run
// most specific first, so when search results cut the whole title at about 60
// characters, only the trailing context is lost. 160 is what results show of
// a description.
const TITLE_PART_LENGTH = 65;
const DESCRIPTION_LENGTH = 160;

const DEFAULT_DESCRIPTIONS = {
  user: "The Digital Public Library of America brings together the riches of America’s libraries, archives, and museums, and makes them freely available to the world.",
  pro: "The DPLA Pro site provides more information about our cultural heritage and ebooks programs for libraries, archives, museums, and other institutions.",
};

class DPLAHead extends React.Component {
  state = { defaultImageUrl: "" };

  componentDidMount() {
    const fullUrl = getCurrentFullUrl();
    let url = fullUrl.substring(0, fullUrl.indexOf("/", 8));
    const siteEnv = process.env.NEXT_PUBLIC_SITE_ENV;
    const localId = process.env.NEXT_PUBLIC_LOCAL_ID;
    if (siteEnv !== "local") {
      url += "/static/images/dpla-logo-square_250.png";
    } else {
      url += `/static/images/${LOCALS[localId].logo}`;
    }
    this.setState({ defaultImageUrl: url });
  }

  render() {
    const { defaultImageUrl } = this.state;
    const localId = process.env.NEXT_PUBLIC_LOCAL_ID;
    const siteEnv = process.env.NEXT_PUBLIC_SITE_ENV;

    const defaultDescription =
      siteEnv === "local"
        ? LOCALS[localId].description
        : DEFAULT_DESCRIPTIONS[siteEnv] || DEFAULT_DESCRIPTIONS.user;

    const defaultPageTitle =
      siteEnv !== "local"
        ? "Digital Public Library of America"
        : LOCALS[localId].name;

    const {
      additionalLinks,
      canonicalUrl,
      seoType,
      pageTitle,
      pageImage,
      pageImageCaption,
      pageDescription,
    } = this.props;
    // Titles and descriptions arrive as Markdown, WordPress HTML or plain
    // text; tags and readers want one plain line. A title may be a list of
    // parts, most specific first; each is cut on its own, so the tag always
    // carries its context (section, exhibition, set).
    const title = [pageTitle]
      .flat()
      .map((part) => truncateAtWord(toPlainText(part), TITLE_PART_LENGTH))
      .filter(Boolean)
      .join(" – ");
    const description = truncateAtWord(
      toPlainText(pageDescription) || defaultDescription,
      DESCRIPTION_LENGTH,
    );

    return (
      <div>
        <Head>
          <meta charSet="utf-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1, shrink-to-fit=no"
          />
          <meta name="referrer" content="origin-when-cross-origin" />
          <meta
            name="description"
            content={description}
          />
          <meta
            property="og:description"
            content={description}
          />
          <meta property="og:site_name" content={defaultPageTitle} />
          <meta name="twitter:card" content="summary" />
          <meta name="twitter:site" content="@dpla" />
          <meta name="twitter:creator" content="@dpla" />
          <meta name="twitter:image" content={pageImage || defaultImageUrl} />
          {pageImageCaption && (
            <meta name="twitter:image:alt" content={pageImageCaption} />
          )}
          <meta
            property="og:image"
            itemProp="image"
            content={pageImage || defaultImageUrl}
          />
          <meta property="og:title" content={title || defaultPageTitle} />
          <meta property="og:type" content={seoType || "website"} />
          {canonicalUrl && (
            <meta property="og:url" content={canonicalUrl} />
          )}
          <meta name="theme-color" content="#ffffff" />
          {siteEnv !== "local" && [
            <link
              key="180"
              rel="apple-touch-icon"
              sizes="180x180"
              href="/static/favicons/apple-touch-icon.png"
            />,
            <link
              key="32"
              rel="icon"
              type="image/png"
              sizes="32x32"
              href="/static/favicons/favicon-32x32.png"
            />,
            <link
              key="16"
              rel="icon"
              type="image/png"
              sizes="16x16"
              href="/static/favicons/favicon-16x16.png"
            />,
            <link
              key="mask"
              rel="mask-icon"
              href="/static/favicons/safari-pinned-tab.svg"
              color="#5bbad5"
            />,
            <link key="manifest" rel="manifest" href="/manifest.json" />,
          ]}
          {siteEnv === "local" && [
            <link
              key="180"
              rel="apple-touch-icon"
              sizes="180x180"
              href={`/static/local/${localId}/${LOCALS[localId].favicon}`}
            />,
            <link
              key="32"
              rel="icon"
              type="image/png"
              sizes="32x32"
              href={`/static/local/${localId}/${LOCALS[localId].favicon}`}
            />,
            <link
              key="16"
              rel="icon"
              type="image/png"
              sizes="16x16"
              href={`/static/local/${localId}/${LOCALS[localId].favicon}`}
            />,
            <link
              key="mask"
              rel="mask-icon"
              href={`/static/local/${localId}/${LOCALS[localId].favicon}`}
              color="#ffffff"
            />,
            <link key="manifest" rel="manifest" href="/manifest.json" />,
          ]}
          {canonicalUrl && (
            <link rel="canonical" href={canonicalUrl} />
          )}
          {additionalLinks}
          <title>{getMetaPageTitle(title)}</title>
        </Head>
      </div>
    );
  }
}

export default DPLAHead;
