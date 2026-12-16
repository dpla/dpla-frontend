import Link from "next/link";

import InlineMarkdown from "components/shared/InlineMarkdown";

import utils from "stylesheets/utils.module.css";

// "Name, Institution", the name linking to the author's other sets when the
// published document gives the author an identifier (and `link` isn't false)
const AuthorCredit = ({ author, link = true }) => (
  <>
    {link && author.identifier ? (
      <Link
        href={{
          pathname: "/primary-source-sets",
          query: { author: author.identifier },
        }}
        className={utils.link}
      >
        <InlineMarkdown>{author.name}</InlineMarkdown>
      </Link>
    ) : (
      <InlineMarkdown>{author.name}</InlineMarkdown>
    )}
    {author.affiliation?.name && (
      <>
        , <InlineMarkdown>{author.affiliation.name}</InlineMarkdown>
      </>
    )}
  </>
);

export default AuthorCredit;
