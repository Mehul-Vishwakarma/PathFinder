import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Map,
  Award,
  CheckSquare,
  Bot,
  Target,
} from "lucide-react";

const navItems = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/roadmap", label: "Roadmap", icon: Map },
  { to: "/skills", label: "Skills", icon: Award },
  { to: "/assessment", label: "Tests", icon: CheckSquare },
  { to: "/tutor", label: "Tutor", icon: Bot },
  { to: "/set-goal", label: "Goal", icon: Target },
];

export function MobileNav() {
  return (
    <nav
      aria-label="Primary mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-slate-900/95 backdrop-blur-md"
    >
      <div className="flex items-stretch justify-around pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-w-[48px] min-h-[48px] w-full py-1.5 text-[10px] font-medium transition-colors ${
                  isActive
                    ? "text-amber-400 bg-amber-500/10"
                    : "text-slate-400 hover:text-slate-100"
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="leading-none">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

export default MobileNav;
