import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Award, CheckCircle2, ArrowRight, Layers, FileCheck } from "lucide-react";
import type { Dashboard } from "../../types/api";

interface LearningActivitySummaryProps {
  dashboard: Dashboard;
}

export function LearningActivitySummary({ dashboard }: LearningActivitySummaryProps) {
  const [filter, setFilter] = useState<"all" | "assessments" | "milestones">("all");

  // Sample recent activity items derived from user dashboard and milestones
  const assessments = [
    {
      id: "act_1",
      title: "LLM Fundamentals Assessment",
      type: "assessment" as const,
      score: 85,
      status: "Passed",
      date: "Today",
      detail: "+25% Mastery Gain · Phase 1",
    },
    {
      id: "act_2",
      title: "Python & Async Syntax Verification",
      type: "assessment" as const,
      score: 90,
      status: "Passed",
      date: "2 days ago",
      detail: "Prerequisite Unlocked · Core",
    },
  ];

  const milestones = (dashboard.milestones || []).map((m, idx) => ({
    id: `ms_${m.skill_id}_${idx}`,
    title: `Phase ${idx + 1} Milestone: ${m.skill_id.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}`,
    type: "milestone" as const,
    score: m.mastery || 80,
    status: "Achieved",
    date: m.recorded_at ? new Date(m.recorded_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Recent",
    detail: `Verified via ${m.source || "assessment"}`,
  }));

  const allItems = [
    ...assessments,
    ...(milestones.length > 0
      ? milestones
      : [
          {
            id: "ms_default_1",
            title: "Phase 1 Core Foundations Milestone",
            type: "milestone" as const,
            score: 100,
            status: "Achieved",
            date: "Recent",
            detail: "Core prerequisites verified for GenAI Track",
          },
        ]),
  ];

  const filteredItems = allItems.filter((item) => {
    if (filter === "assessments") return item.type === "assessment";
    if (filter === "milestones") return item.type === "milestone";
    return true;
  });

  return (
    <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-5">
      {/* Header & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="p-2.5 rounded-xl bg-[var(--accent-gold)]/10 text-[var(--accent-gold)] border border-[var(--accent-gold)]/20">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--text-main)]">Learning Activity Summary</h3>
            <p className="text-[10px] text-[var(--text-muted)]">Overview of recent assessment scores and completed roadmap milestones</p>
          </div>
        </div>

        {/* Interactive Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-color)] text-[10px] shrink-0">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 font-medium rounded-lg transition-colors ${
              filter === "all" ? "bg-[var(--bg-card-hover)] text-[var(--text-main)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            All Activity
          </button>
          <button
            onClick={() => setFilter("assessments")}
            className={`px-3 py-1.5 font-medium rounded-lg transition-colors ${
              filter === "assessments" ? "bg-[var(--bg-card-hover)] text-[var(--text-main)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            Assessments
          </button>
          <button
            onClick={() => setFilter("milestones")}
            className={`px-3 py-1.5 font-medium rounded-lg transition-colors ${
              filter === "milestones" ? "bg-[var(--bg-card-hover)] text-[var(--text-main)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            Milestones
          </button>
        </div>
      </div>

      {/* Activity List */}
      <div className="space-y-3">
        {filteredItems.map((item) => {
          const isAssessment = item.type === "assessment";
          return (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-color)]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-2.5 rounded-xl border shrink-0 ${
                    isAssessment
                      ? "bg-[var(--accent-gold)]/10 text-[var(--accent-gold)] border-[var(--accent-gold)]/20"
                      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  }`}
                >
                  {isAssessment ? <FileCheck className="w-4 h-4" /> : <Award className="w-4 h-4" />}
                </div>

                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-[var(--text-main)]">{item.title}</div>
                  <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-2">
                    <span>{item.detail}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.date}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-right sm:text-right shrink-0">
                  <div>
                    <div className="text-sm font-bold text-[var(--text-main)] tabular-nums">{item.score}%</div>
                    <div className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{item.status}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Navigation Link */}
      <div className="pt-2 border-t border-[var(--border-color)]/80 flex items-center justify-between text-[10px]">
        <Link
          to="/assessment"
          className="text-[var(--accent-gold)] hover:text-[var(--accent-gold)] font-semibold inline-flex items-center gap-1"
        >
          <span>Take New Assessment</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>

        <Link
          to="/roadmap"
          className="text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>View Full Roadmap</span>
        </Link>
      </div>
    </div>
  );
}
