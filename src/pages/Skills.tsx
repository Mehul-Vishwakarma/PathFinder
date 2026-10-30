import { useEffect, useState } from "react";
import { useLearner } from "../app/LearnerContext";
import api from "../services/api";
import type { Recommendation } from "../types/api";
import { CheckCircle2, Lock, ArrowRight, Bot, Target } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

export default function Skills() {
  const { learner } = useLearner();
  const navigate = useNavigate();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSkills() {
      setLoading(true);
      try {
        const pathData = await api.generatePath({
          current_skills: {},
          target_career: learner?.target_career || "genai_engineer",
          hours_per_week: learner?.hours_per_week || 10,
        });
        setRecommendations(pathData.recommendations);
      } catch (err) {
        console.error("Error loading skills:", err);
      } finally {
        setLoading(false);
      }
    }
    loadSkills();
  }, [learner?.target_career]);

  if (loading) {
    return (
      <div className="p-12 text-center text-[var(--text-muted)] flex items-center justify-center gap-3">
        <div className="w-5 h-5 border-2 border-[var(--accent-gold)] border-t-transparent rounded-full animate-spin" />
        <span>Analyzing skill gaps...</span>
      </div>
    );
  }

  const formattedCareer = learner?.target_career
    ? learner.target_career.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
    : "";

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight">Skill Gap Breakdown</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Required mastery vs. current proficiency for <strong className="text-[var(--accent-gold)]">{formattedCareer}</strong>
          </p>
        </div>

        <Link
          to="/set-goal"
          className="px-4 py-2 bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] border border-[var(--border-color)] rounded-xl text-[10px] font-semibold transition-colors shrink-0"
        >
          Change Target Career
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {recommendations.map((rec) => {
          const formattedName = rec.skill_id
            .split("_")
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ");
          const isReady = rec.readiness === "ready";

          return (
            <div
              key={rec.skill_id}
              className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4 hover:border-[var(--border-strong)] transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {isReady ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-[var(--accent-gold)]/70 shrink-0" />
                    )}
                    <h3 className="text-base font-bold text-[var(--text-main)]">{formattedName}</h3>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    Importance: <span className="capitalize font-semibold text-[var(--text-main)]">{rec.importance}</span>
                  </div>
                </div>

                <span
                  className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${
                    isReady ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-[var(--accent-gold)]/10 text-[var(--accent-gold)] border border-[var(--accent-gold)]/20"
                  }`}
                >
                  {isReady ? "Ready to Learn" : "Blocked by Prerequisites"}
                </span>
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                  <span>Current: <strong className="text-[var(--text-main)] tabular-nums">{rec.current_mastery}%</strong></span>
                  <span>Required: <strong className="text-[var(--accent-gold)] tabular-nums">{rec.required_mastery}%</strong></span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--bg-card-hover)] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${isReady ? "bg-[var(--accent-gold)]" : "bg-slate-600"}`}
                    style={{ width: `${Math.min(100, (rec.current_mastery / rec.required_mastery) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 border-t border-[var(--border-color)]/80 flex items-center justify-between gap-2 text-[10px]">
                <button
                  onClick={() => navigate("/tutor", { state: { skill_id: rec.skill_id } })}
                  className="text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1 font-medium"
                >
                  <Bot className="w-3.5 h-3.5 text-blue-400" />
                  <span>Ask AI Tutor</span>
                </button>

                <Link
                  to="/assessment"
                  state={{ skill_id: rec.skill_id }}
                  className="text-[var(--accent-gold)] hover:text-[var(--accent-gold)] font-semibold flex items-center gap-1"
                >
                  <span>Assess Skill</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
