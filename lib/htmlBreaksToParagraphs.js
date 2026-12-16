// PSS text is Markdown, but some of it carries <br> or <br/> tags, which
// react-markdown would show as literal text. A paragraph break is what the
// authors meant.
const htmlBreaksToParagraphs = (text) =>
  typeof text === "string" ? text.replace(/<br\s*\/?>/gi, "\n\n") : text;

export default htmlBreaksToParagraphs;
