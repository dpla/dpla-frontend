import React from "react";
import Markdown from "react-markdown";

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
  markdownLinks,
} from "lib";

import * as gtag from "lib/gtag";

import utils from "stylesheets/utils.module.css";
import css from "./ContentAndMetadata.module.css";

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

const getDomainFromThumbnail = (thumbnailUrl) =>
  /^(?:https?:)?(\/\/[\w.]+\/)/.exec(thumbnailUrl)[1];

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
  state = { isOpen: true }; // show it if js is disabled

  componentDidMount() {
    this.setState({ isOpen: false });
    this.trackSourceView();
  }

  componentDidUpdate(prevProps, prevState, snapshot) {
    this.trackSourceView();
    if (prevProps.openDescription !== this.props.openDescription) {
      this.setState({ isOpen: prevProps.openDescription || false });
    }
  }

  showMoreDescription() {
    this.setState({ isOpen: true });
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
    // some file types aren't stored with full domain
    // so we determine what the full domain is here

    const fullContentUrl =
      source.thumbnailUrl && !/^(?:https?:)?\/\//.test(contentUrl)
        ? `https:${getDomainFromThumbnail(source.thumbnailUrl)}${contentUrl}`
        : contentUrl;

    const viewerComponent = getViewerComponent(
      fileFormat,
      type,
      fullContentUrl,
    );

    const partnerLink = getPartnerLink(dplaItem);
    const partnerName =
      joinIfArray(dplaItem?.partner) || getPartner(source) || "partner site";

    const maxDescriptionLength = 600; //characters
    const descriptionIsLong = source.text
      ? source.text.length > maxDescriptionLength
      : false;

    return (
      <div className={css.wrapper}>
        <div className={`${css.contentAndMetadata} ${utils.container}`}>
          <h1 className={css.contentHeader}>
            <Markdown allowedElements={["emphasis", "text"]} unwrapDisallowed>
              {source.name}
            </Markdown>
          </h1>
          <div className={css.flexWrapper}>
            <div className={css.contentWrapper}>
              <div
                className={`${css.content} ${viewerComponent.type.name === "AudioPlayer" ? css.compact : ""}`}
              >
                {viewerComponent}
              </div>
              {source.text && (
                <div
                  id="dpla-description"
                  className={`${css.description} ${descriptionIsLong ? css.longDescription : ""} ${this.state.isOpen ? css.open : ""}`}
                >
                  <Markdown
                    components={{
                      a(props) {
                        return markdownLinks(props);
                      },
                    }}
                  >
                    {source.text.replace(/<br\/?>/g, "\n\n")}
                  </Markdown>
                </div>
              )}
              {descriptionIsLong && (
                <div
                  id="dpla-showmore"
                  aria-hidden="true"
                  className={`${css.showMore} ${this.state.isOpen ? css.open : ""}`}
                >
                  <span
                    className={css.link}
                    onClick={() => this.showMoreDescription()}
                  >
                    Show full description
                  </span>
                </div>
              )}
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
                </div>
                {getSourceCitation(source, "credits") && (
                  <span className={css.courtesyOf}>
                    <Markdown
                      allowedElements={["emphasis", "text"]}
                      unwrapDisallowed
                    >
                      {joinIfArray(getSourceCitation(source, "credits"))}
                    </Markdown>
                  </span>
                )}
                {source.mainEntity[0]["dct:provenance"] && (
                  <span className={css.courtesyOf}>
                    <Markdown
                      allowedElements={["emphasis", "text"]}
                      unwrapDisallowed
                    >
                      {source.mainEntity[0]["dct:provenance"].name}
                    </Markdown>
                  </span>
                )}
                {source.copyright && (
                  <div className={css.copyrightInfo}>
                    <span className={css.copyrightText}>
                      <Markdown
                        allowedElements={["emphasis", "text"]}
                        unwrapDisallowed
                      >
                        {source.copyright}
                      </Markdown>
                    </span>
                  </div>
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
