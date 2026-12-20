import {
  PSS_MEDIA_BASE,
  PSS_MEDIA_DOWNLOAD_BASE,
} from "../constants/primarySourceSets.js";
import { toPlainText } from "./plainText.js";

// A PSS source's download link, and a file name for it made from the source's
// title and the file's type. Bucket files go through dp.la (see
// PSS_MEDIA_DOWNLOAD_BASE); a file elsewhere is linked as it is.
const getDownload = (title, url, fileFormat) => {
  const href = url.startsWith(PSS_MEDIA_BASE)
    ? PSS_MEDIA_DOWNLOAD_BASE + url.slice(PSS_MEDIA_BASE.length)
    : url;
  const file = url.split(/[?#]/)[0].split("/").pop();
  const extension = (
    String(fileFormat || "")
      .split("/")
      .pop() ||
    /\.([^.]+)$/.exec(file)?.[1] ||
    ""
  )
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const base =
    toPlainText(title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 80)
      .replace(/^-+|-+$/g, "") || "primary-source";
  return { href, name: extension ? `${base}.${extension}` : base };
};

export default getDownload;
