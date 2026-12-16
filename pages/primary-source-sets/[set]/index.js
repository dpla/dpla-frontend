import React from "react";
import { useRouter } from "next/router";

import MainLayout from "components/MainLayout";
import PSSFooter from "components/PrimarySourceSetsComponents/PSSFooter";
import BreadcrumbsModule from "components/PrimarySourceSetsComponents/BreadcrumbsModule";
import SourceSetInfo from "components/PrimarySourceSetsComponents/SingleSet/SourceSetInfo";
import RelatedSets from "components/PrimarySourceSetsComponents/SingleSet/RelatedSets";
import ResourcesTabs from "components/PrimarySourceSetsComponents/SingleSet/ResourcesTabs";
import SourceSetSources from "components/PrimarySourceSetsComponents/SingleSet/SourceSetSources";

import BreadcrumbJsonLd from "components/shared/BreadcrumbJsonLd";

import { removeQueryParams } from "lib";
import { washObject } from "lib/washObject";
import { safeFetch, checkResponseForSSRSafe, upstreamUnavailable, isUpstreamUnavailable, safeJson } from "lib/safeFetch";
import isValidPSSSlug from "lib/isValidPSSSlug";
import { getPublishedPssSlugs, onlyPublished } from "lib/publishedPssSets";
import ServiceUnavailable from "components/shared/ServiceUnavailable";

const videoIcon = "/static/placeholderImages/Video.svg";
const audioIcon = "/static/placeholderImages/Sound.svg";

function SingleSet({ set, temporarilyUnavailable }) {
  const router = useRouter();
  if (temporarilyUnavailable) return <ServiceUnavailable />;
  if (!set) return null;
  const breadcrumbs = [
    { title: "Primary Source Sets", url: { pathname: "/primary-source-sets", query: removeQueryParams(router.query, ["set"]) } },
    { title: set.name, search: "" },
  ];
  return (
    <MainLayout
      pageTitle={set.name}
      pageDescription={
        set.hasPart?.find((item) => item.name === "Overview")?.text
      }
      pageImage={set.repImageUrl || set.thumbnailUrl}
    >
      <BreadcrumbsModule breadcrumbs={breadcrumbs} />
      <BreadcrumbJsonLd breadcrumbs={breadcrumbs} />
      <SourceSetInfo set={set} />
      <ResourcesTabs currentTab="sourceSet" set={set}>
        <SourceSetSources
          sources={set.hasPart.filter(
            (item) => item.disambiguatingDescription === "source",
          )}
        />
      </ResourcesTabs>
      <RelatedSets sets={set.isRelatedTo} />
      <PSSFooter />
    </MainLayout>
  );
}

export async function getServerSideProps(context) {
  const set = context.params?.set;
  if (!isValidPSSSlug(set)) return { notFound: true };
  const [api, publishedSlugs] = await Promise.all([
    safeFetch(
      `${process.env.API_URL}/pss/sets/${encodeURIComponent(set)}?api_key=${process.env.API_KEY}`,
    ),
    getPublishedPssSlugs(),
  ]);
  if (isUpstreamUnavailable(api)) {
    return upstreamUnavailable(context.res, api);
  }
  const apiError = checkResponseForSSRSafe(api, `set "${set}"`);
  if (apiError) return apiError;

  const json = await safeJson(api);
  if (json === null) return upstreamUnavailable(context.res);

  const parts = json.hasPart.map((part) => {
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

  const props = washObject({
    set: {
      ...json,
      hasPart: parts,
      isRelatedTo: onlyPublished(json.isRelatedTo, publishedSlugs),
    },
  });

  return {
    props: props,
  };
}

export default SingleSet;
