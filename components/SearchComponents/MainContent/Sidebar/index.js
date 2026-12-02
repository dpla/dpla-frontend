import React from "react";
import Link from "next/link";
import Router, { useRouter, withRouter } from "next/router";
import Button from "shared/Button";
import Accordion from "components/shared/Accordion";

import InformationIcon from "components/svg/Information";

import {
  possibleFacets,
  qaFacets,
  mapFacetsToURLPrettified,
  prettifiedFacetMap,
  tooltips,
} from "constants/search";
import {
  addCommasToNumber,
  dateRangeStart,
  dateRangeEnd,
  escapeForRegex,
  isDateRangeReversed,
  isValidFacetQuery,
  removeQueryParams,
} from "lib";

import css from "./Sidebar.module.css";

function FacetLink({ queryKey, termObject, disabled, isTooltip }) {
  const router = useRouter();
  const termLabel =
    termObject.term.startsWith("http://rightsstatements") ||
    termObject.term.startsWith("http://creativecommons")
      ? termObject.term
          .replace("http://rightsstatements.org/vocab/", "Rights Statements/")
          .replace("http://creativecommons.org/licenses/", "Creative Commons/")
          .replace("http://creativecommons.org/publicdomain/", "Public Domain/")
          .replaceAll("/", " ")
      : termObject.term;
  if (disabled) {
    return (
      <span className={css.facet}>
        <span className={`${css.facetName} ${css.activeFacetName}`}>
          {`${termLabel} `}
        </span>
        <span className={css.facetCount}>
          {addCommasToNumber(termObject.count)}
        </span>
      </span>
    );
  }

  // some facet names have spaces, and we need to wrap them in " "
  const facetQuery = router.query[queryKey]
    ? [`${router.query[queryKey]}`, `"${[termObject.term]}"`].join("|")
    : `"${termObject.term}"`;

  // A term the API would reject as a filter is shown without a link.
  if (!isValidFacetQuery(facetQuery)) {
    return (
      <span className={css.facet}>
        <span className={css.facetName}>{`${termLabel} `}</span>
        <span className={css.facetCount}>
          {addCommasToNumber(termObject.count)}
        </span>
      </span>
    );
  }

  const href = {
    pathname: router.pathname,
    query: {
      ...router.query,
      [queryKey]: facetQuery,
      page: 1,
    },
  };

  return (
    <div className={css.facet}>
      <span className={css.facetName}>
        <Link href={href} className={css.facetLink}>
          {termLabel}
        </Link>
        {isTooltip && tooltips[termObject.term] != null && (
          <Link
            href={tooltips[termObject.term].link}
            title={tooltips[termObject.term].text}
            aria-label={tooltips[termObject.term].text}
          >
            <InformationIcon className={css.informationIcon} />
          </Link>
        )}
      </span>{" "}
      <Link href={href} className={css.facetCount}>
        {addCommasToNumber(termObject.count)}
      </Link>
    </div>
  );
}

const DATE_FORMATS = "YYYY, YYYY-MM or YYYY-MM-DD";

// Error message for each date input (or null when valid)
function getDateErrors(after, before) {
  const errors = { afterError: null, beforeError: null };
  if (after !== "" && !dateRangeStart(after)) {
    errors.afterError = `Enter a valid "From" date: ${DATE_FORMATS}.`;
  }
  if (before !== "" && !dateRangeEnd(before)) {
    errors.beforeError = `Enter a valid "To" date: ${DATE_FORMATS}.`;
  }
  if (isDateRangeReversed(after, before)) {
    errors.beforeError = 'Enter a "To" date on or after the "From" date.';
  }
  return errors;
}

class DateFacet extends React.Component {
  constructor(props) {
    super(props);
    const after = this.props.after || "";
    const before = this.props.before || "";
    this.state = { after, before, ...getDateErrors(after, before) };
    this.afterInput = React.createRef();
    this.beforeInput = React.createRef();
  }

  componentDidUpdate(prevProps, prevState, snapshot) {
    if (
      this.props.after !== prevProps.after ||
      this.props.before !== prevProps.before
    ) {
      this.setState((_prevState, props) => {
        const after = props.after || "";
        const before = props.before || "";
        return { after, before, ...getDateErrors(after, before) };
      });
    }
  }

  // Clear a shown error once the text is fixed; new errors wait for blur
  handleText(name, value) {
    this.setState((prevState) => {
      const dates = { after: prevState.after, before: prevState.before };
      dates[name] = value.trim();
      const errors = getDateErrors(dates.after, dates.before);
      return {
        ...dates,
        afterError: prevState.afterError && errors.afterError,
        beforeError: prevState.beforeError && errors.beforeError,
      };
    });
  }

  validate = () => {
    this.setState((prevState) =>
      getDateErrors(prevState.after, prevState.before),
    );
  };

  handleKeyDown(e) {
    if (e.keyCode === 13) {
      this.handleDateSubmit(e);
    }
  }

  async handleDateSubmit(e) {
    e.preventDefault();
    const errors = getDateErrors(this.state.after, this.state.before);
    this.setState(errors);
    if (errors.afterError) {
      this.afterInput.current.focus();
      return;
    }
    if (errors.beforeError) {
      this.beforeInput.current.focus();
      return;
    }

    const dateProps = this.getDateProps();
    try {
      await Router.push({
        pathname: this.props.router.pathname,
        query: {
          ...removeQueryParams(this.props.router.query, ["after", "before"]),
          ...dateProps,
          page: 1,
        },
      });
    } catch {}
  }

  getDateProps() {
    const dateProps = {};
    if (this.state.after !== "") dateProps.after = this.state.after;
    if (this.state.before !== "") dateProps.before = this.state.before;
    return dateProps;
  }

  render() {
    // NOTE: this form should maybe be wrapping the entire sidebar?
    const { router } = this.props;
    const { afterError, beforeError } = this.state;
    const formVals = {
      ...removeQueryParams(router.query, ["after", "before", "page"]),
      page: 1,
    };
    return (
      <form
        action={router.pathname}
        method="get"
        className={css.dateRangeFacet}
        onSubmit={(e) => this.handleDateSubmit(e)}
      >
        <label className={css.dateFacet} htmlFor="after-date">
          <span>From ({DATE_FORMATS})</span>
          <input
            id="after-date"
            type="text"
            name="after"
            value={this.state.after}
            ref={this.afterInput}
            aria-invalid={afterError ? "true" : "false"}
            aria-describedby={afterError ? "after-date-error" : undefined}
            onChange={(e) => this.handleText("after", e.target.value)}
            onBlur={this.validate}
            onKeyDown={(e) => this.handleKeyDown(e)}
          />
        </label>
        <label className={css.dateFacet} htmlFor="before-date">
          <span>To</span>
          <input
            id="before-date"
            type="text"
            name="before"
            value={this.state.before}
            ref={this.beforeInput}
            aria-invalid={beforeError ? "true" : "false"}
            aria-describedby={beforeError ? "before-date-error" : undefined}
            onChange={(e) => this.handleText("before", e.target.value)}
            onBlur={this.validate}
            onKeyDown={(e) => this.handleKeyDown(e)}
          />
        </label>
        {/* Announce new errors from one live region */}
        <div aria-live="polite">
          {afterError && (
            <p id="after-date-error" className={css.dateError}>
              {afterError}
            </p>
          )}
          {beforeError && (
            <p id="before-date-error" className={css.dateError}>
              {beforeError}
            </p>
          )}
        </div>
        {Object.entries(formVals).map(([k, v]) => {
          return <input type="hidden" name={k} key={k} value={v} />;
        })}
        <Button type="secondary" className={css.dateButton} mustSubmit={true}>
          Update
        </Button>
      </form>
    );
  }
}

class Sidebar extends React.Component {
  componentDidUpdate(prevProps, prevState, snapshot) {
    if (
      possibleFacets.some(
        (facet) => this.props.facets[facet] !== prevProps.facets[facet],
      ) ||
      prevProps.query !== this.props.query
    ) {
      this.forceUpdate();
    }
  }

  render() {
    const { router, facets } = this.props;
    const siteEnv = process.env.NEXT_PUBLIC_SITE_ENV;
    const isFacetValueInQuery = (facetKey, value) =>
      router.query[mapFacetsToURLPrettified[facetKey]] &&
      // handles case of sources with both
      // "moving image" and "image" as types
      new RegExp('"' + escapeForRegex(value) + '"').test(
        router.query[mapFacetsToURLPrettified[facetKey]],
      );
    const items = Object.keys(facets)
      .map((key, i) => {
        if (siteEnv === "local" && key.indexOf("provider.name") !== -1) {
          return null;
        } else if (
          key.indexOf("sourceResource.date") === -1 &&
          key.indexOf("tags") === -1
        ) {
          return {
            name: prettifiedFacetMap[key],
            // first two items should be expanded as well as any items
            // with an active subitem found in the query string
            active:
              i < 2 ||
              facets[key].terms.some((termObject) =>
                isFacetValueInQuery(key, termObject.term),
              ),
            type: "term",
            subitems: facets[key].terms.map((termObject) => {
              return {
                content: qaFacets.includes(key) ? (
                  <FacetLink
                    termObject={termObject}
                    queryKey={mapFacetsToURLPrettified[key]}
                    disabled={isFacetValueInQuery(key, termObject.term)}
                    isTooltip={key === "rightsCategory"}
                  />
                ) : null,
              };
            }),
          };
        } else {
          return null;
        }
      })
      .filter((x) => x !== null);

    const dateProps = {};
    if (router.query.after) dateProps.after = router.query.after;
    if (router.query.before) dateProps.before = router.query.before;
    items.splice(3, 0, {
      name: prettifiedFacetMap["sourceResource.date.begin"],
      active: true,
      type: "date",
      subitems: <DateFacet router={router} {...dateProps} />,
    });

    return (
      <div className={css.sidebar}>
        <h2>Refine your search</h2>
        <Accordion items={items} />
      </div>
    );
  }
}

export default withRouter(Sidebar);
