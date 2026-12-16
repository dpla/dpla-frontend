import React from "react";
import InlineMarkdown from "components/shared/InlineMarkdown";

import MinimalLayout from "components/MainLayout/components/MinimalLayout";
import PSSFooter from "components/PrimarySourceSetsComponents/PSSFooter";
import TeachersGuide from "components/PrimarySourceSetsComponents/SingleSet/TeachersGuide";

import utils from "stylesheets/utils.module.css";
import { washObject } from "lib/washObject";
import { safeFetch, checkResponseForSSRSafe, upstreamUnavailable, isUpstreamUnavailable, safeJson } from "lib/safeFetch";
import isValidPSSSlug from "lib/isValidPSSSlug";
import ServiceUnavailable from "components/shared/ServiceUnavailable";

class Printable extends React.Component {
  componentDidMount() {
    if (!this.props.temporarilyUnavailable) window.print();
  }

  render() {
    const { set, teachingGuide, temporarilyUnavailable } = this.props;
    if (temporarilyUnavailable) return <ServiceUnavailable />;
    if (!set) return null;
    return (
      <MinimalLayout
        route={this.props.router}
        isPrintable={true}
        pageTitle={["Teaching Guide (print)", set.name]}
        pageDescription={`Printable teaching guide for the primary source set ${set.name}.`}
      >
        <div className={utils.container}>
          <h1 className={utils.printableH1}>
            <InlineMarkdown>
              {set.name}
            </InlineMarkdown>
          </h1>
        </div>
        <TeachersGuide
          teachingGuide={teachingGuide}
          isPrintable={true}
          setName={set.name}
        />
        <PSSFooter />
      </MinimalLayout>
    );
  }
}

export async function getServerSideProps({ query, res }) {
  if (!isValidPSSSlug(query.set)) return { notFound: true };
  const url = `${process.env.API_URL}/pss/sets/${encodeURIComponent(query.set)}?api_key=${process.env.API_KEY}`;
  const setRes = await safeFetch(url);
  if (isUpstreamUnavailable(setRes)) {
    return upstreamUnavailable(res, setRes);
  }
  const setError = checkResponseForSSRSafe(setRes, `set "${query.set}"`);
  if (setError) return setError;
  const set = await safeJson(setRes);
  if (set === null) return upstreamUnavailable(res);
  const teachingGuide = set.hasPart.find(
    (item) => item.disambiguatingDescription === "guide",
  );
  const props = washObject({
    set,
    teachingGuide,
  });

  return {
    props: props,
  };
}

export default Printable;
