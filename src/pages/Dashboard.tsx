import { useLearner } from "../app/LearnerContext";
import { SummaryCards } from "../components/dashboard/SummaryCards";
import { NextActionCard } from "../components/dashboard/NextActionCard";
import { SkillGapsSection } from "../components/dashboard/SkillGapsSection";
import { Sparkles, MapPin, CheckCircle, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { LearningActivitySummary } from "../components/dashboard/LearningActivitySummary";

export default function Dashboard() {
  const { learner, dashboard, isLoading } = useLearner();

  if (isLoading || !dashboard) {
    return (
      <div className="p-12 text-center text-[var(--text-muted)] flex items-center justify-center gap-3">
        <div className="w-5 h-5 border-2 border-[var(--accent-gold)] border-t-transparent rounded-full animate-spin" />
        <span>Loading workspace dashboard...</span>
      </div>
    );
  }

  const formattedRole = (learner?.target_career || "genai_engineer")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-main)] tracking-tight">
            Welcome back, {learner?.name || "Learner"}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Track your progress toward <strong className="text-[var(--accent-gold)]">{formattedRole}</strong> ({learner?.hours_per_week || 10} hours/week)
          </p>
        </div>

        <Link
          to="/set-goal"
          className="px-4 py-2 bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] border border-[var(--border-color)] rounded-xl text-[10px] font-semibold transition-colors"
        >
          Edit Career Goal
        </Link>
      </div>

      {/* Recommended Next Action */}
      <NextActionCard nextAction={dashboard.next_action} />

      {/* Summary KPI Cards */}
      <SummaryCards dashboard={dashboard} />

      {/* Learning Activity Summary Widget */}
      <LearningActivitySummary dashboard={dashboard} />

      {/* Priority Skill Gaps */}
      <SkillGapsSection skills={dashboard.skill_mastery} />

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
          <div className="flex items-center gap-2 text-[var(--accent-gold)] text-[10px] font-semibold uppercase tracking-wider">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>Roadmap Overview</span>
          </div>
          <h3 className="text-lg font-bold text-[var(--text-main)]">Adaptive Learning Roadmap</h3>
          <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
            Follow your multi-phase path designed around prerequisite dependencies and target skill thresholds.
          </p>
          <Link
            to="/roadmap"
            className="inline-flex items-center gap-2 text-[10px] font-semibold text-[var(--accent-gold)] hover:text-[var(--accent-gold)] pt-2"
          >
            <span>Explore Full Roadmap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
          <div className="flex items-center gap-2 text-blue-400 text-[10px] font-semibold uppercase tracking-wider">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>AI Tutor Context</span>
          </div>
          <h3 className="text-lg font-bold text-[var(--text-main)]">Instant AI Skill Explanation</h3>
          <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
            Need help with a complex concept or code implementation? Your AI Tutor uses your exact profile for answers.
          </p>
          <Link
            to="/tutor"
            className="inline-flex items-center gap-2 text-[10px] font-semibold text-blue-400 hover:text-blue-300 pt-2"
          >
            <span>Ask AI Tutor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
