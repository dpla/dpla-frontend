import { decodeNamedCharacterReference } from "decode-named-character-reference";

// Decodes HTML character references: every HTML5 named one (case-sensitive:
// &Eacute; is not &eacute;) and numeric ones, decimal or hex. Unknown names
// and invalid code points are left as they are.
const decodeHTMLEntities = (str) =>
  str.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (entity, name) => {
    if (name[0] !== "#") return decodeNamedCharacterReference(name) || entity;
    const code = /^#x/i.test(name)
      ? parseInt(name.slice(2), 16)
      : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });

export default decodeHTMLEntities;
