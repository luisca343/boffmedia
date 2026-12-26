import { openUrl, webBaseUrl } from "../runtime";

/** Opens a link found inside a text (a changelog entry, a pack's description)
 *  in the system browser. Site-relative links belong to the web, and following
 *  one here would replace the launcher with that page. */
export function openTextLink(url: string): void {
  const destination = url.startsWith("/") || url.startsWith("#")
    ? new URL(url, webBaseUrl()).toString()
    : url;
  void openUrl(destination).catch(() => undefined);
}
