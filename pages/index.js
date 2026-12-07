import React from "react";

import MainLayout from "components/MainLayout";
import HomeUser from "components/HomePageComponents/HomeUser";
import ServiceUnavailable from "components/shared/ServiceUnavailable";

import { exhibitHomePage, loadExhibition } from "lib/exhibitionsStatic";

import { addCommasToNumber, flattenMenuItems, getMenuItemSlug, getMenuItemUrl, isMenuChildOf } from "lib";

import {
  HEADER_DESCRIPTION_TOKEN,
  NUMBER_OF_USER_GUIDES_TO_SHOW,
} from "constants/home";

import {
  ABOUT_MENU_ENDPOINT,
  GUIDES_ENDPOINT,
  HOMEPAGE_ID,
  NEWS_USER_ENDPOINT,
  PAGES_ENDPOINT,
} from "constants/content-pages";

import { washObject } from "lib/washObject";
import serializeJsonLd from "lib/serializeJsonLd";
import {
  safeFetch,
  cancelBodies,
  wpAuthFetchOptions,
  wpAcfUrl,
  wpDraftUrl,
  isUpstreamUnavailable,
  upstreamUnavailable,
  safeJson,
} from "lib/safeFetch";

const USER_BASE_URL = process.env.NEXT_PUBLIC_USER_BASE_URL?.replace(/\/$/, "");
const WEBSITE_JSON_LD =
  process.env.NEXT_PUBLIC_SITE_ENV === "user" && USER_BASE_URL
    ? serializeJsonLd({
        "@context": "https://schema.org",
        "@type": "WebSite",
        url: USER_BASE_URL,
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${USER_BASE_URL}/search?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      })
    : null;

function Home({
  sourceSets,
  guides,
  exhibitions,
  headerDescription,
  news,
  content,
  temporarilyUnavailable,
}) {
  if (temporarilyUnavailable) return <ServiceUnavailable />;
  const siteEnv = process.env.NEXT_PUBLIC_SITE_ENV;
  return (
    <MainLayout
      hidePageHeader={siteEnv === "user"}
      hideSearchBar={siteEnv === "pro"}
    >
      {WEBSITE_JSON_LD && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: WEBSITE_JSON_LD }}
        />
      )}
      <div id="main" role="main">
        <HomeUser
          sourceSets={sourceSets}
          exhibitions={exhibitions}
          guides={guides}
          headerDescription={headerDescription}
          news={news}
          content={content}
        />
      </div>
    </MainLayout>
  );
}

export async function getServerSideProps(context) {
  if (process.env.NEXT_PUBLIC_SITE_ENV === "local") {
    return {
      notFound: true,
    };
  }

  const { draftMode } = context;
  const authOptions = wpAuthFetchOptions(draftMode);

  // fetch home info, item count, guides menu, and news posts in parallel
  const baseEndpoint = wpAcfUrl(`${PAGES_ENDPOINT}/${HOMEPAGE_ID}`);
  const endpoint = draftMode ? wpDraftUrl(baseEndpoint) : baseEndpoint;
  const apiUrl = `${process.env.API_URL}/items?page_size=0&api_key=${process.env.API_KEY}`;
  const homePromise = safeFetch(endpoint, authOptions);
  const secondaryPromises = [
    safeFetch(apiUrl),
    safeFetch(ABOUT_MENU_ENDPOINT),
    safeFetch(wpAcfUrl(NEWS_USER_ENDPOINT)),
  ];

  try {
    const homeRes = await homePromise;
    if (isUpstreamUnavailable(homeRes))
      return upstreamUnavailable(context.res, homeRes);
    if (!homeRes?.ok) {
      await cancelBodies(homeRes);
      return { notFound: true };
    }
    const homepageJson = await safeJson(homeRes);
    if (homepageJson === null) return upstreamUnavailable(context.res, homeRes);

    const [itemsRes, aboutMenuRes, newsRes] =
      await Promise.all(secondaryPromises);

    // fetch featured exhibits data
    const featuredExhibitSlugs = homepageJson.acf.featured_exhibits;

    const featuredExhibits = await Promise.all(
      featuredExhibitSlugs.map(async (exhibit) => {
        const exhibitJson = await loadExhibition(exhibit.exhibit_id);
        const homePage = exhibitHomePage(exhibitJson);
        const thumbnailUrl =
          homePage.page_blocks[0].attachments[0].files[0].file_urls.fullsize;

        return {
          name: exhibitJson.title,
          repImageUrl: thumbnailUrl,
          thumbnailUrl,
          featured: false,
          href: `/exhibitions/${exhibitJson.slug}`,
        };
      }),
    );

    // fetch featured primary source sets data
    const featuredPrimarySourceSets =
      homepageJson.acf.featured_primary_source_sets;

    const sourceSets = [];
    featuredPrimarySourceSets.forEach((featuredSet) => {
      if (featuredSet) {
        const setWithLinkInfo = {
          ...featuredSet,
          href: `/primary-source-sets/${featuredSet.primary_source_set_id}`,
          repImageUrl: featuredSet.image_url,
        };
        sourceSets.push(setWithLinkInfo);
      }
    });

    // item count
    let headerDescription = homepageJson.acf.header_description;
    let itemCount = 0; // default handles unexpected error
    if (itemsRes?.ok) {
      const itemsJson = await safeJson(itemsRes);

      if (itemsJson !== null && "count" in itemsJson) {
        if (itemsJson.count.value !== undefined) {
          itemCount = itemsJson.count.value; // ElasticSearch 7
        } else {
          itemCount = itemsJson.count; // ElasticSearch 6
        }
      }
      headerDescription = headerDescription.replace(
        HEADER_DESCRIPTION_TOKEN,
        addCommasToNumber(itemCount),
      );
    } else {
      headerDescription = headerDescription.replace(
        HEADER_DESCRIPTION_TOKEN,
        "over 50,000,000",
      );
    }

    // fetch user guides data
    let guides = [];
    if (!aboutMenuRes?.ok) {
      console.log("Unable to load user guides.", aboutMenuRes?.status);
    } else {
      const aboutMenuJson = await safeJson(aboutMenuRes);
      if (aboutMenuJson !== null) {
        aboutMenuJson.items = flattenMenuItems(aboutMenuJson.items);
        const indexPageItem = aboutMenuJson.items.find(
          (item) => item.url === GUIDES_ENDPOINT,
        );
        if (indexPageItem) {
          guides = (
            await Promise.all(
              aboutMenuJson.items
                .filter(
                  (item) => isMenuChildOf(item, indexPageItem),
                )
                .slice(0, NUMBER_OF_USER_GUIDES_TO_SHOW)
                .map(async (guide) => {
                  const guideRes = await safeFetch(
                    wpAcfUrl(getMenuItemUrl(guide)),
                  );
                  if (!guideRes?.ok) {
                    console.log(
                      "Unable to load guide.",
                      getMenuItemSlug(guide),
                      guideRes?.status,
                    );
                    return null;
                  }
                  const guideJson = await safeJson(guideRes);
                  if (guideJson === null) return null;
                  return {
                    ...guide,
                    slug: guideJson.slug ?? getMenuItemSlug(guide),
                    summary: guideJson.acf.summary,
                    title: guideJson.title.rendered,
                    displayTitle: guideJson.acf.display_title,
                    color: guideJson.acf.color,
                    illustration: guideJson.acf.illustration,
                  };
                }),
            )
          ).filter(Boolean);
        }
      }
    }

    // news posts
    let newsItems = [];
    if (!newsRes?.ok) {
      console.log("Unable to load news posts.", newsRes?.status);
    } else {
      newsItems = (await safeJson(newsRes)) ?? [];
    }

    return {
      props: washObject({
        sourceSets,
        guides,
        exhibitions: featuredExhibits,
        headerDescription,
        news: newsItems,
        content: homepageJson,
      }),
    };
  } catch (e) {
    console.error("[SSR] getServerSideProps failed:", e);
    // Only treat network-level fetch failures (TypeError with a cause set by
    // undici) as upstream unavailability. All other errors (shape mismatches,
    // app bugs) surface as 500s so they don't get silently masked as 503.
    if (e instanceof TypeError && e.cause) {
      return upstreamUnavailable(context.res);
    }
    throw e;
  } finally {
    // Release secondary responses left unread by an early return or error
    for (const promise of secondaryPromises) {
      promise.then((response) => cancelBodies(response));
    }
  }
}

export default Home;
