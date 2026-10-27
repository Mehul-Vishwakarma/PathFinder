import { useEffect } from "react";

interface RouteMetaProps {
  path: string;
  title: string;
  description?: string;
  noindex?: boolean;
}

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export function RouteMeta({ path, title, description, noindex }: RouteMetaProps) {
  useEffect(() => {
    const fullTitle = title ? `${title}` : "PathFinder — Adaptive Learning Platform";
    document.title = fullTitle;

    if (description) upsertMeta("name", "description", description);

    upsertMeta(
      "name",
      "robots",
      noindex ? "noindex, nofollow" : "index, follow"
    );

    // SPA routes share one HTML document — keep canonical + OG tags in sync
    // with the active route so shares and rendered crawls see the right URL.
    const url = `${window.location.origin}${path === "/" ? "/" : path}`;

    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", url);

    upsertMeta("property", "og:url", url);
    upsertMeta("property", "og:title", fullTitle);
    if (description) upsertMeta("property", "og:description", description);
    upsertMeta("name", "twitter:title", fullTitle);
    if (description) upsertMeta("name", "twitter:description", description);
  }, [path, title, description, noindex]);

  return null;
}
