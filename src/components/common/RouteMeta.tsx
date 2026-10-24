import { useEffect } from "react";

interface RouteMetaProps {
  path: string;
  title: string;
  description?: string;
  noindex?: boolean;
}

export function RouteMeta({ title, description, noindex }: RouteMetaProps) {
  useEffect(() => {
    document.title = title ? `${title}` : "SkillForge AI — Adaptive Learning Platform";

    let metaDesc = document.querySelector('meta[name="description"]');
    if (description) {
      if (!metaDesc) {
        metaDesc = document.createElement("meta");
        metaDesc.setAttribute("name", "description");
        document.head.appendChild(metaDesc);
      }
      metaDesc.setAttribute("content", description);
    }

    let metaRobots = document.querySelector('meta[name="robots"]');
    if (!metaRobots) {
      metaRobots = document.createElement("meta");
      metaRobots.setAttribute("name", "robots");
      document.head.appendChild(metaRobots);
    }
    metaRobots.setAttribute("content", noindex ? "noindex, nofollow" : "index, follow");
  }, [title, description, noindex]);

  return null;
}
