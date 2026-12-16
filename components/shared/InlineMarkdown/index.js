import Markdown from "react-markdown";

// A short Markdown string shown inline (a title, a name): italics only, with
// no paragraph or other wrapper. react-markdown matches allowedElements
// against HTML tag names, so italics are "em".
const InlineMarkdown = ({ children }) => (
  <Markdown allowedElements={["em"]} unwrapDisallowed>
    {children}
  </Markdown>
);

export default InlineMarkdown;
