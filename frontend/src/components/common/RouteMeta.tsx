import { useEffect } from "react";

const SITE_NAME = "PathFinder";
const ORIGIN = "https://path-finder-zeta-blond.vercel.app";

/** Fallback description matching index.html, used when a route has none. */
const DEFAULT_DESCRIPTION =
  "PathFinder analyzes your career goal, current skills, and skill gaps to build a " +
  "prerequisite-aware learning path that adapts as your mastery grows.";

/**
 * Sets the document title, meta description, canonical URL and social tags for
 * the current route.
 *
 * This is a SPA: Google executes JavaScript when crawling, so route-level
 * metadata does get indexed — but the static shell in index.html is what ranks
 * while crawling and in any non-JS fetch. Both are kept consistent so the two
 * never disagree.
 */
export function RouteMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  noindex = false,
}: {
  /** Page title without the site suffix, e.g. "Sign in". */
  title: string;
  description?: string;
  /** Route path, used to build the canonical URL. */
  path: string;
  /** Set for learner-scoped screens that must never be indexed. */
  noindex?: boolean;
}) {
  const fullTitle = title === SITE_NAME ? title : `${title} | ${SITE_NAME}`;
  const canonical = `${ORIGIN}${path}`;

  useEffect(() => {
    document.title = fullTitle;

    setMeta("name", "description", description);
    setMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");
    setMeta("property", "og:title", fullTitle);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", canonical);
    setMeta("name", "twitter:title", fullTitle);
    setMeta("name", "twitter:description", description);

    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = canonical;
  }, [fullTitle, description, canonical, noindex]);

  return null;
}

function setMeta(attr: "name" | "property", key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}