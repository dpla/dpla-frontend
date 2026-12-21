import React from "react";
import ExpandableText from "components/PrimarySourceSetsComponents/ExpandableText";
import PssMarkdown from "components/PrimarySourceSetsComponents/PssMarkdown";
import InlineMarkdown from "components/shared/InlineMarkdown";

import {
  ZoomableImageViewer,
  AudioPlayer,
  VideoPlayer,
  PDFViewer,
} from "components/shared/mediaViewers";
import CiteButton from "components/shared/CiteButton";

import {
  buildGaEvent,
  GA_EVENTS,
  clickThroughLinkProps,
  joinIfArray,
  getItemId,
  getPartner,
  getTitle,
  getContributor,
} from "lib";

import * as gtag from "lib/gtag";
import { PSS_MEDIA_BASE } from "constants/primarySourceSets";
import getDownload from "lib/pssDownload";

import utils from "stylesheets/utils.module.css";
import css from "./ContentAndMetadata.module.css";
import buttonCss from "components/shared/Button/Button.module.css";

import LinkIcon from "components/svg/LinkIcon";
import ExternalLink from "components/svg/ExternalLink";
import Link from "next/link";
import { withRouter } from "next/router";

// Where the partner hosts the item, from the DPLA item record. Only a web
// address is linked: the value comes from partner metadata.
const getPartnerLink = (dplaItem) => {
  const shownAt = dplaItem?.isShownAt;
  const url = Array.isArray(shownAt) ? shownAt[0] : shownAt;
  return typeof url === "string" && /^https?:\/\//i.test(url) ? url : null;
};

const getSourceCitation = (source, type = "citation") =>
  source.mainEntity[0]["citation"]
    ? source.mainEntity[0]["citation"].filter(
        (ref) => ref["disabmiguationDescription"] === type,
      )[0]?.["text"]
    : source.mainEntity[0]["citation"];

const getViewerComponent = (fileFormat, type, pathToFile) => {
  if (type === "MediaObject") {
    return <PDFViewer pathToFile={pathToFile} height={"100%"} />;
  } else if (type === "ImageObject") {
    return <ZoomableImageViewer pathToFile={pathToFile} />;
  } else if (type === "AudioObject") {
    return <AudioPlayer pathToFile={pathToFile} fileFormat={fileFormat} />;
  } else if (type === "VideoObject") {
    return <VideoPlayer pathToFile={pathToFile} fileFormat={fileFormat} />;
  } else {
    return <div />;
  }
};

// Media is a full URL, or the name of a file in the PSS media bucket.
const mediaUrl = (contentUrl) =>
  /^(?:https?:)?\/\//.test(contentUrl)
    ? contentUrl
    : new URL(contentUrl, PSS_MEDIA_BASE).href;

// GA fields for a source. The item id falls back to the source's own, so an
// event keeps it when the item record could not be fetched; the links to the
// item use only a fetched record.
const sourceEventFields = (source, setSlug, dplaItem) => ({
  itemId: dplaItem?.itemId || getItemId(source),
  title: getTitle(source),
  partner: dplaItem?.partner || getPartner(source),
  contributor: dplaItem?.contributor || getContributor(source),
  collection: dplaItem?.collection,
  source_set: setSlug,
});

class ContentAndMetadata extends React.Component {
  componentDidMount() {
    this.trackSourceView();
  }

  componentDidUpdate() {
    this.trackSourceView();
  }

  trackSourceView() {
    // asPath commits with props.
    // window.location can run ahead of them on back and forward navigation.
    const { source, router, dplaItem } = this.props;
    const fullPath = router.asPath;

    if (fullPath !== this.lastTrackedPath) {
      gtag.event(
        buildGaEvent(
          GA_EVENTS.PRIMARY_SOURCE_VIEW,
          sourceEventFields(source, router.query.set, dplaItem),
        ),
      );
      this.lastTrackedPath = fullPath;
    }
  }

  render() {
    const { source, router, dplaItem } = this.props;
    const setSlug = router.query.set;
    const type = source.mainEntity[0]["@type"];
    const { fileFormat, contentUrl } = source.mainEntity[0].associatedMedia[0];
    const url = mediaUrl(contentUrl);
    const viewerComponent = getViewerComponent(fileFormat, type, url);
    const download = contentUrl
      ? getDownload(source.name, url, fileFormat)
      : null;

    const partnerLink = getPartnerLink(dplaItem);
    const partnerName =
      joinIfArray(dplaItem?.partner) || getPartner(source) || "partner site";

    // Long descriptions get the serif long-form style and a collapsible box;
    // ExpandableText shows its toggle only when the text overflows the cut
    const maxDescriptionLength = 600; //characters
    const descriptionIsLong = source.text
      ? source.text.length > maxDescriptionLength
      : false;

    return (
      <div className={css.wrapper}>
        <div className={`${css.contentAndMetadata} ${utils.container}`}>
          <h1 className={css.contentHeader}>
            <InlineMarkdown>{source.name}</InlineMarkdown>
          </h1>
          <div className={css.flexWrapper}>
            <div className={css.contentWrapper}>
              <div
                className={`${css.content} ${viewerComponent.type.name === "AudioPlayer" ? css.compact : ""}`}
              >
                {viewerComponent}
              </div>
              {source.text &&
                (descriptionIsLong ? (
                  // keyed so a new source starts collapsed
                  <ExpandableText
                    key={source["@id"]}
                    className={`${css.description} ${css.longDescription}`}
                    collapsedClassName={css.collapsed}
                    moreLabel="Show full description"
                  >
                    <PssMarkdown>{source.text}</PssMarkdown>
                  </ExpandableText>
                ) : (
                  <div className={css.description}>
                    <PssMarkdown>{source.text}</PssMarkdown>
                  </div>
                ))}
            </div>
            <div className={css.metadata}>
              <div className={css.sourceInfo}>
                <div className={css.buttons}>
                  {getSourceCitation(source) && (
                    <div
                      className={`${css.citeButton} ${css.faveAndCiteButtons}`}
                    >
                      <CiteButton
                        toCiteText="item"
                        freeText={getSourceCitation(source)}
                        className={""}
                        title={source.name}
                      />
                    </div>
                  )}
                  {download && (
                    <div className={css.faveAndCiteButtons}>
                      <a
                        className={`${buttonCss.buttonBase} ${buttonCss.buttonGhost} ${css.downloadButton}`}
                        href={download.href}
                        download={download.name}
                      >
                        Download this item
                      </a>
                    </div>
                  )}
                </div>
                {getSourceCitation(source, "credits") && (
                  <span className={css.courtesyOf}>
                    <InlineMarkdown>
                      {joinIfArray(getSourceCitation(source, "credits"))}
                    </InlineMarkdown>
                  </span>
                )}
                {source.mainEntity[0]["dct:provenance"] && (
                  <span className={css.courtesyOf}>
                    <InlineMarkdown>
                      {source.mainEntity[0]["dct:provenance"].name}
                    </InlineMarkdown>
                  </span>
                )}
                {dplaItem?.itemId && (
                  <>
                    <div className={css.divider} />
                    <div className={css.linkWrapper}>
                      <Link
                        className={css.sourceLink}
                        href={`/item/${dplaItem.itemId}`}
                      >
                        <LinkIcon className={css.linkIcon} />
                        <span className={css.linkText}>
                          View item information
                        </span>
                      </Link>
                    </div>
                    {partnerLink && (
                      <div className={css.linkWrapper}>
                        <a
                          href={partnerLink}
                          className={css.sourceLink}
                          {...clickThroughLinkProps(
                            buildGaEvent(
                              GA_EVENTS.CLICK_THROUGH,
                              sourceEventFields(source, setSlug, dplaItem),
                            ),
                          )}
                        >
                          <ExternalLink className={css.externalIcon} />
                          <span className={css.linkText}>
                            View in {partnerName}
                          </span>
                        </a>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className={css.tipsForStudents}>
                <h2 className={css.tipsForStudentsHeader}>Tips for Students</h2>
                <p className={css.tipDirections}>For this source, consider:</p>
                <ul className={css.tips}>
                  <li className={css.tip}>the author&apos;s point of view</li>
                  <li className={css.tip}>the author&apos;s purpose</li>
                  <li className={css.tip}>historical context</li>
                  <li className={css.tip}>audience</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}

export default withRouter(ContentAndMetadata);
