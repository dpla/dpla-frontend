import React from "react";

import MainLayout from "components/MainLayout";
import AllSets from "components/PrimarySourceSetsComponents/AllSets";
import PSSFooter from "components/PrimarySourceSetsComponents/PSSFooter";
import {washObject} from "lib/washObject";
import { safeFetch, checkResponseForSSRSafe, upstreamUnavailable, isUpstreamUnavailable, safeJson } from "lib/safeFetch";
import ServiceUnavailable from "components/shared/ServiceUnavailable";

import { TITLE } from "constants/primarySourceSets";
import { setFilters, filterSets } from "lib/pssTerms";

function PrimarySourceSets({ sets, menus, author, temporarilyUnavailable }) {
  if (temporarilyUnavailable) return <ServiceUnavailable />;
  return (
    <div>
      <MainLayout pageTitle={author ? [`Sets by ${author.name}`, TITLE] : TITLE}>
        <div id="main" role="main" data-cy={"pss-home"}>
          <AllSets sets={sets} menus={menus} author={author} />
        </div>
        <PSSFooter/>
      </MainLayout>
    </div>
  );
}

// Every published set is read, and filtered here: the menus list the terms
// the sets use, and authors can't be filtered through the API
export async function getServerSideProps({ query, res }) {
  const url = `${process.env.API_URL}/pss/sets?api_key=${process.env.API_KEY}`;
  const fetchRes = await safeFetch(url);
  if (isUpstreamUnavailable(fetchRes)) {
    return upstreamUnavailable(res, fetchRes);
  }
  const resError = checkResponseForSSRSafe(fetchRes, "PSS sets");
  if (resError) return resError;
  const json = await safeJson(fetchRes);
  if (json === null) return upstreamUnavailable(res);
  const all = Array.isArray(json.itemListElement) ? json.itemListElement : [];
  const filters = setFilters(all, query);
  const props = washObject({
    sets: {
      ...json,
      // Only what the list shows: the page's props reach the browser
      itemListElement: filterSets(all, filters).map(
        ({ "@id": id, name, repImageUrl, thumbnailUrl, about }) => ({
          "@id": id,
          name,
          repImageUrl,
          thumbnailUrl,
          about,
        }),
      ),
    },
    menus: filters.menus,
    author: filters.author,
  });
  return {
    props: props,
  };
}

export default PrimarySourceSets;
