import Markdown from "react-markdown";

import { htmlBreaksToParagraphs, markdownLinks } from "lib";

// PSS rich text: overviews, teaching guides, resources, source descriptions
const PssMarkdown = ({ children }) => (
  <Markdown components={{ a: markdownLinks }}>
    {htmlBreaksToParagraphs(children)}
  </Markdown>
);

export default PssMarkdown;
