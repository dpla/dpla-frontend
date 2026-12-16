const isInternalHost = hostname =>
  hostname === "dp.la" ||
  hostname.endsWith(".dp.la") ||
  hostname === "dpla.wpengine.com" ||
  hostname === "localhost";

const markdownLinks = reference => {
  const href = reference.$ref || reference.href;
  // react-markdown blanks a link whose scheme it does not allow (tel:, say):
  // show the link text as plain text
  if (!href) return reference.children;
  const className = isExternal(href) ? "external" : "";
  return (
    <a href={href} className={className}>
      {reference.children}
    </a>
  );
};

const isExternal = href => {
  if (href.startsWith("/") && !href.startsWith("//")) return false;
  try {
    const { protocol, hostname } = new URL(href);
    if (protocol !== "http:" && protocol !== "https:") return false;
    return !isInternalHost(hostname.toLowerCase());
  } catch {
    return false;
  }
};

export default markdownLinks;