import React from "react";
import { useRouter, withRouter } from "next/router";

import MainLayout from "components/MainLayout";
import PSSFooter from "components/PrimarySourceSetsComponents/PSSFooter";
import BreadcrumbsModule from "components/PrimarySourceSetsComponents/BreadcrumbsModule";
import BreadcrumbJsonLd from "components/shared/BreadcrumbJsonLd";
import ContentAndMetadata from "components/PrimarySourceSetsComponents/Source/components/ContentAndMetadata";
import SourceCarousel from "components/PrimarySourceSetsComponents/Source/components/SourceCarousel";

import { extractSourceId, getItemId, parseDplaItemRecord } from "lib";
import { DPLA_ITEM_ID_REGEX } from "constants/items";
import { washObject } from "lib/washObject";
import {
  safeFetch,
  checkResponseForSSRSafe,
  upstreamUnavailable,
  isUpstreamUnavailable,
  safeJson,
} from "lib/safeFetch";
import isValidPSSSlug from "lib/isValidPSSSlug";
import ServiceUnavailable from "components/shared/ServiceUnavailable";

const videoIcon = "/static/placeholderImages/Video.svg";
const audioIcon = "/static/placeholderImages/Sound.svg";

function Source({
  source,
  set,
  sources,
  currentSourceIdx,
  prevSourceUrl,
  nextSourceUrl,
  dplaItem,
  temporarilyUnavailable,
}) {
  const router = useRouter();
  if (temporarilyUnavailable) return <ServiceUnavailable />;
  if (!source || !set) return null;

  const breadcrumbs = [
    { title: "Primary Source Sets", url: { pathname: "/primary-source-sets" } },
    {
      title: set.name,
      url: { pathname: `/primary-source-sets/${router.query.set}` },
    },
    { title: source.name, url: "" },
  ];

  const headLinks = [
    prevSourceUrl && <link key="prev" rel="prev" href={prevSourceUrl} />,
    nextSourceUrl && <link key="next" rel="next" href={nextSourceUrl} />,
  ].filter(Boolean);

  return (
    <MainLayout
      pageTitle={source.name}
      pageDescription={`${source.name} – from the primary source set ${set.name}`}
      pageImage={source.thumbnailUrl}
      headLinks={headLinks.length ? headLinks : undefined}
    >
      <BreadcrumbsModule breadcrumbs={breadcrumbs} />
      <BreadcrumbJsonLd breadcrumbs={breadcrumbs} />
      <div id="main" role="main">
        <ContentAndMetadata source={source} dplaItem={dplaItem} />
      </div>
      <SourceCarousel
        sources={sources}
        currentSourceIdx={currentSourceIdx}
        set={set}
      />
      <PSSFooter />
    </MainLayout>
  );
}

export async function getServerSideProps(context) {
  const set = context.params?.set;
  const source = context.params?.source;
  if (!isValidPSSSlug(set) || !isValidPSSSlug(source))
    return { notFound: true };
  const [sourceRes, setRes] = await Promise.all([
    safeFetch(
      `${process.env.API_URL}/pss/sources/${encodeURIComponent(source)}?api_key=${process.env.API_KEY}`,
    ),
    safeFetch(
      `${process.env.API_URL}/pss/sets/${encodeURIComponent(set)}?api_key=${process.env.API_KEY}`,
    ),
  ]);
  if (isUpstreamUnavailable(sourceRes) || isUpstreamUnavailable(setRes)) {
    return upstreamUnavailable(context.res, sourceRes, setRes);
  }
  const sourceError = checkResponseForSSRSafe(sourceRes, `source "${source}"`);
  if (sourceError) return sourceError;
  const setError = checkResponseForSSRSafe(setRes, `set "${set}"`);
  if (setError) return setError;

  const [sourceText, setJson] = await Promise.all([
    sourceRes.text(),
    safeJson(setRes),
  ]);
  if (setJson === null) return upstreamUnavailable(context.res);
  let sanitizedSourceJson;
  try {
    sanitizedSourceJson = JSON.parse(sourceText.replace(/\r\n/gi, ""));
  } catch (err) {
    console.warn(
      `[SSR] PSS source body is not valid JSON for source "${source}" (Content-Type: ${sourceRes.headers?.get("content-type") ?? "unknown"}): ${err.message}`,
    );
    return upstreamUnavailable(context.res);
  }
  const parts = setJson.hasPart.map((part) => {
    let thumbnailUrl = part.thumbnailUrl;
    let useDefaultImage = false;
    const type =
      part.mainEntity && part.mainEntity[0] && part.mainEntity[0]["@type"];
    if (type === "AudioObject") {
      thumbnailUrl = audioIcon;
      useDefaultImage = true;
    } else if (type === "VideoObject") {
      thumbnailUrl = videoIcon;
      useDefaultImage = true;
    }
    return { ...part, thumbnailUrl, useDefaultImage };
  });

  // PSS records often lack provider entries.
  // Fetch the DPLA record (like exhibitions do) and let its fields fill the
  // events and the links to the item. A source with no DPLA item, or whose
  // item is gone, gets neither.
  const dplaItemId = getItemId(sanitizedSourceJson);
  let dplaItem = null;
  if (DPLA_ITEM_ID_REGEX.test(dplaItemId)) {
    const itemRes = await safeFetch(
      `${process.env.API_URL}/items/${dplaItemId}?api_key=${process.env.API_KEY}`,
    );
    const itemJson = itemRes?.ok ? await safeJson(itemRes) : null;
    if (itemJson?.docs?.length) {
      const record = parseDplaItemRecord(itemJson);
      dplaItem = {
        itemId: dplaItemId,
        partner: record.partner,
        contributor: record.contributor,
        collection: record.collection,
        // Read here, not through parseDplaItemRecord: exhibitions spread
        // that record into their GA events, where this does not belong.
        isShownAt: itemJson.docs[0].isShownAt,
      };
    }
  }

  const sourceId = sanitizedSourceJson["@id"];
  const sources = parts.filter((p) => p.disambiguatingDescription === "source");
  const currentSourceIdx = sources.findIndex((s) => s["@id"] === sourceId);
  const baseUrl = (process.env.NEXT_PUBLIC_USER_BASE_URL || "").replace(
    /\/+$/,
    "",
  );
  const prevSourceUrl =
    currentSourceIdx > 0
      ? `${baseUrl}/primary-source-sets/${set}/sources/${extractSourceId(sources[currentSourceIdx - 1]["@id"])}`
      : null;
  const nextSourceUrl =
    currentSourceIdx !== -1 && currentSourceIdx < sources.length - 1
      ? `${baseUrl}/primary-source-sets/${set}/sources/${extractSourceId(sources[currentSourceIdx + 1]["@id"])}`
      : null;

  const props = washObject({
    source: sanitizedSourceJson,
    dplaItem,
    set: { ...setJson, hasPart: parts },
    sources,
    currentSourceIdx,
    prevSourceUrl,
    nextSourceUrl,
  });

  return { props };
}

export default withRouter(Source);
