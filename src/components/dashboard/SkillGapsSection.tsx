import { Link } from "react-router-dom";
import { ArrowRight, Lock, CheckCircle2 } from "lucide-react";
import type { SkillMastery } from "../../types/api";

interface SkillGapsSectionProps {
  skills: SkillMastery[];
}

export function SkillGapsSection({ skills }: SkillGapsSectionProps) {
  const topSkills = skills.slice(0, 6);

  return (
    <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-[var(--text-main)]">Priority Skill Gaps</h3>
          <p className="text-[10px] text-[var(--text-muted)]">Target vs. current mastery calculated from career requirements</p>
        </div>
        <Link
          to="/skills"
          className="text-[10px] font-medium text-[var(--accent-gold)] hover:text-[var(--accent-gold)] inline-flex items-center gap-1"
        >
          View All Skills
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {topSkills.map((s) => {
          const isReady = s.status === "ready";
          const progressPercent = Math.min(100, Math.round((s.current_mastery / (s.target_mastery || 100)) * 100));

          return (
            <div
              key={s.skill_id}
              className="p-4 rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-color)]/80 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isReady ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-[var(--accent-gold)]/70 shrink-0" />
                  )}
                  <span className="text-sm font-semibold text-[var(--text-main)]">{s.skill_name}</span>
                </div>
                <span
                  className={`text-xs px-2 py-0.5 rounded font-medium ${
                    isReady ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-[var(--accent-gold)]/10 text-[var(--accent-gold)] border border-[var(--accent-gold)]/20"
                  }`}
                >
                  {isReady ? "Ready to Learn" : "Blocked by Prereqs"}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                  <span>Mastery: <strong className="text-[var(--text-main)] tabular-nums">{s.current_mastery}%</strong> / {s.target_mastery}%</span>
                  <span className="tabular-nums font-semibold text-[var(--accent-gold)]">{s.gap > 0 ? `Gap: ${s.gap}%` : "Mastered"}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--bg-card-hover)] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${isReady ? "bg-[var(--accent-gold)]" : "bg-slate-600"}`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
