import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Map,
  Award,
  CheckSquare,
  Bot,
  Target,
  X,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: (open: boolean) => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/roadmap", label: "Adaptive Roadmap", icon: Map },
    { to: "/skills", label: "Skill Gaps", icon: Award },
    { to: "/assessment", label: "Assessments", icon: CheckSquare },
    { to: "/tutor", label: "AI Tutor", icon: Bot },
    { to: "/set-goal", label: "Edit Career Goal", icon: Target },
  ];

  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const close = () => onClose(false);

  return (
    <aside
      className={`w-64 border-r border-[var(--border-color)] bg-[var(--bg-card)]/50 flex flex-col justify-between p-4 shrink-0 transition-transform duration-300 ease-in-out ${
        isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      } fixed md:relative z-50 top-0 left-0 h-full`}
      aria-label="Workspace navigation"
    >
      <div className="flex items-center justify-between mb-6">
        <div className="px-3 py-2 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
          Workspace
        </div>
        <button
          onClick={close}
          className="md:hidden p-1.5 rounded-md hover:bg-[var(--bg-card-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={close}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-[var(--accent-gold)]/15 text-[var(--accent-gold)] border border-[var(--accent-gold)]/20"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card-hover)]"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 bg-[var(--bg-card)]/40 border border-[var(--border-color)] rounded-xl space-y-2">
        <div className="text-[10px] font-semibold text-[var(--text-main)]">Adaptive Engine</div>
        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          Roadmaps and skill readiness recalculate instantly when assessment scores or mastery updates are recorded.
        </p>
      </div>
    </aside>
  );
}
