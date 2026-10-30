import { useEffect } from "react";

interface RouteMetaProps {
  path: string;
  title: string;
  description?: string;
  noindex?: boolean;
}

function upsertMeta(attr: "name" | "property", key: string, content: string, doc: Document) {
  let el = doc.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = doc.createElement("meta");
    el.setAttribute(attr, key);
    doc.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export function RouteMeta({ path, title, description, noindex }: RouteMetaProps) {
  useEffect(() => {
    const doc = document;
    const fullTitle = title ? `${title}` : "PathFinder — Adaptive Learning Platform";
    doc.title = fullTitle;

    const url = `${window.location.origin}${path === "/" ? "/" : path}`;

    // Batch: collect mutations, then apply in a single pass to minimize layout thrashing
    const updates: Array<() => void> = [];

    if (description) {
      updates.push(() => upsertMeta("name", "description", description, doc));
    }
    updates.push(() => upsertMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow", doc));

    let canonical = doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = doc.createElement("link");
      canonical.setAttribute("rel", "canonical");
      doc.head.appendChild(canonical);
    }
    updates.push(() => (canonical.href = url));
    updates.push(() => upsertMeta("property", "og:url", url, doc));
    updates.push(() => upsertMeta("property", "og:title", fullTitle, doc));
    if (description) updates.push(() => upsertMeta("property", "og:description", description, doc));
    updates.push(() => upsertMeta("name", "twitter:title", fullTitle, doc));
    if (description) updates.push(() => upsertMeta("name", "twitter:description", description, doc));

    // Apply all DOM mutations in one batch
    updates.forEach((apply) => apply());
  }, [path, title, description, noindex]);

  return null;
}
