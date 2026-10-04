import { NavLink } from "react-router-dom";
import {
 Award,
  ClipboardCheck,
  LayoutDashboard,
  Map,
  Sparkles,
  Target,
} from "lucide-react";

interface NavItem {
  to: string;
  label: string;
  Icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/roadmap", label: "Roadmap", Icon: Map },
  { to: "/skills", label: "Skills", Icon: Award },
  { to: "/assessment", label: "Assessment", Icon: ClipboardCheck },
  { to: "/tutor", label: "AI Tutor", Icon: Sparkles },
  { to: "/set-goal", label: "Set Goal", Icon: Target },
];

export function Sidebar() {
  return (
    <nav className="sidebar" aria-label="Primary">
      <div className="sidebar__brand">
        <div className="sidebar__brand-name">PathFinder</div>
        <div className="sidebar__brand-tagline">Personalized Learning Intelligence</div>
      </div>

      <div className="sidebar__section-label">Learning</div>

      {NAV_ITEMS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            isActive ? "nav-link nav-link--active" : "nav-link"
          }
        >
          <span className="nav-link__icon" aria-hidden="true">
            <Icon size={16} />
          </span>
          {label}
        </NavLink>
      ))}

      <div className="sidebar__footer">
        Phase 8 — Frontend Foundation
      </div>
    </nav>
  );
}
