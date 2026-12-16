import React from "react";
import { withRouter } from "next/router";
import MainLayout from "components/MainLayout";
import HarmfulContent from "components/shared/HarmfulContent";
import OptionsBar from "components/SearchComponents/OptionsBar";
import FiltersList from "components/SearchComponents/FiltersList";
import MainContent from "components/SearchComponents/MainContent";

import {
  dateRangeStart,
  dateRangeEnd,
  getDataProviderName,
  getItemThumbnail,
  isBalanced,
  isDateRangeReversed,
} from "lib";
import {
  safeFetch,
  isUpstreamUnavailable,
  markUpstreamUnavailable,
  cancelBodies,
  safeJson,
} from "lib/safeFetch";

import {
  possibleFacets,
  qaFacets,
  mapFacetsToURLPrettified,
  splitAndURIEncodeFacet,
  pageSizeOptions,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from "constants/search";

import { LOCALS } from "constants/local";
import {
  getItemIdsWithStatus,
  getTouchedItemIds,
} from "lib/transcriptStore";
import { TRANSCRIPT_STATUSES } from "constants/transcribe";

import MaxPageError from "components/SearchComponents/MaxPageError";
import { washObject } from "lib/washObject";
import FilterQueryError from "components/SearchComponents/FilterQueryError";
import SearchError from "components/SearchComponents/SearchError";

// Format a raw DPLA API item into the shape the search results UI expects. Shared by the
// normal ES path and the transcription-status browse (the API multi-fetch returns the
// same item shape).
function formatItemDoc(result) {
  return {
    ...result.sourceResource,
    thumbnailUrl: getItemThumbnail(result),
    thumbnailSourceUrl: result.object,
    id: result.id ? result.id : result.sourceResource["@id"],
    sourceUrl: result.isShownAt,
    provider: result.provider && result.provider.name,
    dataProvider: getDataProviderName(result.dataProvider),
    useDefaultImage: !result.object,
  };
}

// Props for SearchError. `retryAfter` turns on auto-retry; leave it null after a 4xx.
function fetchErrorProps(retryAfter = null) {
  return {
    props: washObject({
      fetchError: true,
      retryAfter,
      results: { docs: [], facets: {} },
    }),
  };
}

// Results for one explicit transcription status: item ids from DynamoDB, hydrated via the
// DPLA API multi-fetch (/items/{id,id,...}), paginated over the id list.
async function transcriptionStatusResults(status, page, pageSize) {
  const ids = await getItemIdsWithStatus(status);
  const count = ids.length;
  const pageIds = ids.slice((page - 1) * pageSize, page * pageSize);
  if (!pageIds.length) return { docs: [], count };

  const url =
    `${process.env.API_URL}/items/${pageIds.join(",")}` +
    `?api_key=${process.env.API_KEY}`;
  const res = await safeFetch(url);
  if (isUpstreamUnavailable(res)) return { unavailable: true, res };
  if (!res.ok) return { fetchError: true, res };
  const json = await safeJson(res);
  if (!json || !Array.isArray(json.docs)) return { unavailable: true, res };
  return { docs: json.docs.map(formatItemDoc), count };
}

class Search extends React.Component {
  state = {
    showSidebar: false,
  };

  toggleFilters = () => {
    this.setState((prevState) => ({ showSidebar: !prevState.showSidebar }));
  };

  render() {
    const {
      router,
      results,
      numberOfActiveFacets,
      pageCount,
      currentPage,
      aboutness,
      filterQueryError,
      maxPageError,
      fetchError,
      retryAfter,
    } = this.props;

    const query = router.query.q;
    let itemCount = 0; // default handles unexpected error
    if (results && "count" in results) {
      if (results.count.value !== undefined) {
        itemCount = results.count.value; // ElasticSearch 7
      } else {
        itemCount = results.count; // ElasticSearch 6
      }
    }

    return (
      <MainLayout
        isSearchPage={true}
        pageTitle={[
          query || "All items",
          currentPage > 1 && `Page ${currentPage}`,
          "Search Results",
        ]}
        pageDescription={
          query ? `Search results for “${query}”.` : "Search all items."
        }
      >
        {!fetchError && (
          <OptionsBar
            showFilters={this.state.showSidebar}
            currentPage={currentPage}
            itemCount={itemCount}
            onClickToggleFilters={this.toggleFilters}
            numberOfActiveFacets={numberOfActiveFacets}
          />
        )}
        <HarmfulContent />
        {!fetchError && (
          <FiltersList
            showFilters={this.state.showSidebar}
            onClickToggleFilters={this.toggleFilters}
            facets={results?.facets ?? {}}
          />
        )}
        {fetchError && <SearchError retryAfter={retryAfter} />}
        {!fetchError && currentPage <= MAX_PAGE_SIZE && (
          <MainContent
            hideSidebar={!this.state.showSidebar}
            paginationInfo={{
              pageCount: pageCount,
              currentPage: currentPage,
            }}
            facets={results?.facets ?? {}}
            results={results?.docs ?? []}
            aboutness={aboutness}
          />
        )}
        {maxPageError && (
          <MaxPageError maxPage={MAX_PAGE_SIZE} requestedPage={currentPage} />
        )}
        {filterQueryError && <FilterQueryError />}
      </MainLayout>
    );
  }
}

export async function getServerSideProps(context) {
  const siteEnv = process.env.NEXT_PUBLIC_SITE_ENV;
  const localId = process.env.NEXT_PUBLIC_LOCAL_ID;

  const query = context.query;

  // Redirect malformed URLs where &amp; was used as a param separator instead of &,
  // causing keys like "amp;page" or "amp;amp;page" to appear. This accumulates when
  // links are copied from HTML source and re-saved through CMS editors.
  if (Object.keys(query).some((k) => k.startsWith("amp;"))) {
    const cleaned = {};
    for (const [key, val] of Object.entries(query)) {
      if (key.startsWith("amp;")) {
        const cleanKey = key.replace(/^(amp;)+/, "");
        if (!(cleanKey in cleaned)) cleaned[cleanKey] = val;
      } else {
        cleaned[key] = val; // non-amp keys always win over amp-prefixed equivalents
      }
    }
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(cleaned)) {
      if (Array.isArray(val)) {
        val.forEach((v) => {
          params.append(key, v);
        });
      } else {
        params.set(key, val);
      }
    }
    return { redirect: { destination: `/search?${params.toString()}`, permanent: false } };
  }

  const isLocal = siteEnv === "local";
  let local = isLocal ? LOCALS[localId] : {};
  const isQA = siteEnv === "cqa";

  if (Array.isArray(query.q)) {
    query.q = query.q[0];
  }

  if (query.q) {
    // Truncate before balance check
    query.q = query.q.trim().substring(0, 200).replace(/[\uD800-\uDBFF]$/, "");
  }

  if (query.q && !isBalanced(query.q)) {
    // User gave us something that will blow up, strip it out.
    query.q = query.q.replace(/['"\[\](){}]/g, "");
  }

  if (query.q) {
    // unescaped slashes and colons will blow up the API query
    query.q = query.q.replace(/[\/:]/g, "").trim().replace(/\\+$/, "");
  }

  const q = query.q
    ? encodeURIComponent(query.q).replace(/'/g, "%27").replace(/"/g, "%22")
    : "";

  let filters = isLocal && local.filters ? local.filters : [];
  let tags = isLocal && local.tags ? local.tags : [];
  if (query.tags) {
    const queryTags = Array.isArray(query.tags)
      ? query.tags
      : new Array(query.tags);

    tags = tags.concat(queryTags);
  }

  let hasDates = false;
  const theseFacets = isQA ? qaFacets : possibleFacets;

  const queryArray = theseFacets
    .map((facet) => {
      if (facet.indexOf("sourceResource.date") !== -1 && !hasDates) {
        hasDates = true; // do it only once for date queries
        // the date “facets” from ES do not map to the way the API expects requests
        // remove whatever is after the last period (“begin” or “end”)
        facet = facet.replace(".begin", "");
        facet = facet.replace(".end", "");
        // dates are special (also all those pretty/uglifiers should be one object instead of three but ¯\_(ツ)_/¯)
        // Ignore range that starts after it ends
        if (isDateRangeReversed(query.after, query.before)) {
          return "";
        }
        // Match items that overlap the range
        let dateQuery = [];
        const startDate = dateRangeStart(query.after);
        if (startDate) {
          dateQuery.push(`${facet}.after=${startDate}`);
        }
        const endDate = dateRangeEnd(query.before);
        if (endDate) {
          dateQuery.push(`${facet}.before=${endDate}`);
        }
        return dateQuery.join("&");
      }
      // everyone else
      if (
        query[mapFacetsToURLPrettified[facet]] &&
        facet.indexOf("sourceResource.date") === -1
      ) {
        return `${facet}=${splitAndURIEncodeFacet(
          query[mapFacetsToURLPrettified[facet]],
        )}`;
      }
      return "";
    })
    .filter((facetQuery) => facetQuery !== "");

  const facetQueries = queryArray.join("&");

  // Transcribe "browse by transcription status": derive the requested status up front so
  // a valid status browse isn't rejected as an "unfiltered" query below (it would be if
  // the local ever carried no tags/filters).
  const rawStatus = Array.isArray(query.transcription_status)
    ? query.transcription_status[0]
    : query.transcription_status;
  const transcriptionStatus =
    isLocal && localId === "transcribe" && rawStatus ? rawStatus : null;
  const isStatusBrowse =
    !!transcriptionStatus &&
    (TRANSCRIPT_STATUSES.includes(transcriptionStatus) ||
      transcriptionStatus === "untranscribed");

  const isUnfilteredQuery =
    (!q || q.length < 2) &&
    filters.length === 0 &&
    tags.length === 0 &&
    !facetQueries;

  if (isUnfilteredQuery && !isStatusBrowse) {
    return {
      props: {
        filterQueryError: true,
        results: { docs: [], facets: {} },
      },
    };
  }

  let sort_by = "";
  if (query.sort_by === "title") {
    sort_by = "sourceResource.title";
  } else if (query.sort_by === "created") {
    sort_by = "sourceResource.date.begin";
  }
  const sort_order = query.sort_order || "";

  let page_size = query.page_size || DEFAULT_PAGE_SIZE;
  const acceptedPageSizes = pageSizeOptions.map((item) => item.value);
  if (acceptedPageSizes.indexOf(page_size) === -1) {
    page_size = DEFAULT_PAGE_SIZE;
  }

  let page = query.page || 1;

  // For an explicit status, serve the matching items from DynamoDB (hydrated via the API
  // multi-fetch). "untranscribed" is the absence of a record, handled by exclusion in the
  // ES path below.
  if (transcriptionStatus && TRANSCRIPT_STATUSES.includes(transcriptionStatus)) {
    const result = await transcriptionStatusResults(
      transcriptionStatus,
      Number(page),
      Number(page_size),
    );
    if (result.unavailable) {
      return fetchErrorProps(
        await markUpstreamUnavailable(context.res, result.res),
      );
    }
    if (result.fetchError) {
      await cancelBodies(result.res);
      context.res.statusCode = 502;
      return fetchErrorProps();
    }
    return {
      props: washObject({
        results: { docs: result.docs, count: result.count, facets: {} },
        numberOfActiveFacets: 0,
        currentPage: Number(page),
        pageCount: Math.ceil(result.count / page_size),
        aboutness: { docs: [], count: 0 },
        filterQueryError: false,
      }),
    };
  }

  // get the aboutness links
  let aboutness = {};
  if (isLocal && q.length > 2) {
    const aboutness_max = 4;
    const provider = local["provider"];
    const location = local["locationFacet"];
    const subject = local["subjectFacet"];
    const apiKey = process.env.API_KEY;
    const apiUrl = process.env.API_URL;
    const query =
      `${encodeURIComponent(q)}%20AND%20` +
      `(sourceResource.spatial.name:${location}` +
      `%20OR%20sourceResource.subject.name:${subject})` +
      `%20AND%20NOT%20provider.name:${provider}&`;
    const url =
      `${apiUrl}/items?api_key=${apiKey}` +
      `&exact_field_match=true&q=${query}`;

    let aboutnessJson = { docs: [], count: 0 };
    try {
      const res = await fetch(url);
      if (res.ok) aboutnessJson = await res.json();
    } catch (error) {
      // Purposefully ignoring errors for aboutness requests
    }

    const aboutnessDocs = aboutnessJson.docs
      .map(formatItemDoc)
      .splice(0, aboutness_max);
    const aboutnessCount = aboutnessJson.count;
    aboutness = { docs: aboutnessDocs, count: aboutnessCount };
  }

  if (page > MAX_PAGE_SIZE) {
    context.res.statusCode = 400;
    return {
      props: {
        maxPageError: true,
        currentPage: page,
        results: { docs: [], facets: {} },
      },
    };
  } else {
    const numberOfActiveFacets = facetQueries
      .split(/(&|\+AND\+)/)
      .filter((facet) => facet && facet !== "+AND+" && facet !== "&").length;

    const facetsParam = `&facets=${theseFacets.join(",")}&${facetQueries}`;
    const filtersParam = filters.map((x) => `&filter=${x}`).join("");
    const tagsParam = tags
      .map((x) => `&tags=${encodeURIComponent(x)}`)
      .join("");
    const url =
      `${process.env.API_URL}/items` +
      `?api_key=${process.env.API_KEY}` +
      `&exact_field_match=true` +
      `&q=${q}` +
      `&page=${encodeURIComponent(page)}` +
      `&page_size=${page_size}` +
      `&sort_order=${encodeURIComponent(sort_order)}` +
      `&sort_by=${sort_by}` +
      facetsParam +
      filtersParam +
      tagsParam;

    const res = await safeFetch(url);
    if (isUpstreamUnavailable(res)) {
      return fetchErrorProps(await markUpstreamUnavailable(context.res, res));
    }
    if (!res.ok) {
      // A 4xx is not a capacity problem. Keep its status.
      await cancelBodies(res);
      context.res.statusCode = res.status;
      return fetchErrorProps();
    }

    const json = await safeJson(res);
    if (!json || !Array.isArray(json.docs)) {
      return fetchErrorProps(await markUpstreamUnavailable(context.res, res));
    }

    // api response for facets
    let docs = json.docs.map(formatItemDoc);

    // Transcribe "untranscribed" browse: drop items that already have any transcription
    // (untranscribed is the absence of a record, so it can't be a positive DynamoDB set)
    // and reduce the reported total by the touched count. NOTE: this excludes touched ids
    // from the already-paginated page, so a page can be slightly short; excluding *before*
    // pagination needs the transcribe-local index (deferred — see the storage doc). Fine
    // at alpha scale, where the touched set is a tiny fraction of the corpus.
    if (transcriptionStatus === "untranscribed") {
      const touched = new Set(await getTouchedItemIds());
      docs = docs.filter((doc) => !touched.has(doc.id));
      json.count = Math.max(0, json.count - touched.size);
    }

    // order facets per ui requirements
    const apiFacets = json.facets ?? {};
    const newFacets = {};
    theseFacets.forEach((facet) => {
      if (apiFacets[facet]) newFacets[facet] = apiFacets[facet];
    });

    if (tags) {
      newFacets["tags"] = {
        _type: "terms",
        terms: tags,
      };
    }

    json.facets = newFacets;

    const pageCount = Math.min(
      Math.ceil(json.count / page_size),
      MAX_PAGE_SIZE,
    );

    const props = washObject({
      results: { ...json, docs },
      numberOfActiveFacets,
      currentPage: page,
      pageCount,
      aboutness: aboutness,
      filterQueryError: false,
    });

    return {
      props: props,
    };
  }
}

export default withRouter(Search);
