// Route lookup for /local/markdown. Locals without linked markdown pages
// (wisconsin, florida, nwdh, njde) have no `routes` key, so a lookup there must
// return undefined (and 404) instead of throwing.
const localMarkdownRoute = (local, asPath) => local?.routes?.[asPath];

export default localMarkdownRoute;
