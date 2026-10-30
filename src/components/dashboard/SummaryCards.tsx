import { TrendingUp, BookOpen, CheckCircle, Clock } from "lucide-react";
import type { Dashboard } from "../../types/api";

interface SummaryCardsProps {
  dashboard: Dashboard;
}

export function SummaryCards({ dashboard }: SummaryCardsProps) {
  const cards = [
    {
      title: "Overall Progress",
      value: `${dashboard.overall_progress}%`,
      subtitle: `${dashboard.completed_resources} of ${dashboard.total_resources} resources finished`,
      icon: TrendingUp,
      color: "text-[var(--accent-gold)] bg-[var(--accent-gold)]/10 border-[var(--accent-gold)]/20",
    },
    {
      title: "Completed Resources",
      value: `${dashboard.completed_resources}`,
      subtitle: `${dashboard.in_progress_resources} in progress`,
      icon: CheckCircle,
      color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      title: "Study Pace",
      value: `${dashboard.hours_per_week || 10}h/wk`,
      subtitle: "Target weekly commitment",
      icon: Clock,
      color: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    },
    {
      title: "Estimated Time Left",
      value: `${dashboard.estimated_time_remaining || 32}h`,
      subtitle: `~${Math.ceil((dashboard.estimated_time_remaining || 32) / (dashboard.hours_per_week || 10))} weeks remaining`,
      icon: BookOpen,
      color: "text-purple-400 bg-purple-500/10 border-purple-500/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c, i) => {
        const Icon = c.icon;
        return (
          <div
            key={i}
            className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] flex flex-col justify-between gap-3 hover:border-[var(--border-strong)] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium text-[var(--text-muted)]">{c.title}</span>
              <div className={`p-2 rounded-xl border ${c.color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--text-main)] tabular-nums">{c.value}</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">{c.subtitle}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
