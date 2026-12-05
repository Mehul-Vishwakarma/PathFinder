import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

interface LogoProps {
  /** Route the wordmark links to. Defaults to the landing page. */
  to?: string;
  /** Optional override for the outer link classes. */
  className?: string;
}

const DEFAULT_CLASSES =
  "inline-flex items-center gap-2.5 text-xl font-bold tracking-tight text-white";

export function Logo({ to = "/", className }: LogoProps) {
  return (
    <Link to={to} className={className ?? DEFAULT_CLASSES}>
      <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
        <Compass className="w-6 h-6" aria-hidden="true" />
      </div>
      <span className="bg-gradient-to-r from-white via-slate-100 to-amber-200 bg-clip-text text-transparent">
        PathFinder
      </span>
    </Link>
  );
}
