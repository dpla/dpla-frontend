// Hidden honeypot checkbox shared by the contact, feedback and newsletter
// forms: the browser posts its checked state as "1" ("" when unchecked), so
// only "1" means a bot filled the field in.
const isHoneypotTripped = (body) => body?.i_prefer_usps_mail === "1";

module.exports = { isHoneypotTripped };
