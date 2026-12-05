import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Map,
  Award,
  CheckSquare,
  Bot,
  Target,
} from "lucide-react";

export function Sidebar() {
  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/roadmap", label: "Adaptive Roadmap", icon: Map },
    { to: "/skills", label: "Skill Gaps", icon: Award },
    { to: "/assessment", label: "Assessments", icon: CheckSquare },
    { to: "/tutor", label: "AI Tutor", icon: Bot },
    { to: "/set-goal", label: "Edit Career Goal", icon: Target },
  ];

  return (
    <aside className="w-64 border-r border-slate-800 bg-slate-900/50 flex flex-col justify-between p-4 shrink-0 hidden md:flex">
      <nav className="space-y-1">
        <div className="px-3 py-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all motion-card ${
                  isActive
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/60"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 bg-slate-800/40 border border-slate-800 rounded-xl space-y-2">
        <div className="text-xs font-semibold text-slate-200">Adaptive Engine</div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Roadmaps and skill readiness recalculate instantly when assessment scores or mastery updates are recorded.
        </p>
      </div>
    </aside>
  );
}
