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
      <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-3">
        <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <span>Analyzing skill gaps...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Skill Gap Breakdown</h1>
          <p className="text-sm text-slate-400 mt-1">
            Required mastery vs. current proficiency for <strong className="text-amber-400">{learner?.target_career?.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}</strong>
          </p>
        </div>

        <Link
          to="/set-goal"
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 rounded-xl text-xs font-semibold transition-colors shrink-0"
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
              className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 hover:border-slate-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {isReady ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-amber-500/70 shrink-0" />
                    )}
                    <h3 className="text-base font-bold text-white">{formattedName}</h3>
                  </div>
                  <div className="text-xs text-slate-400">
                    Importance: <span className="capitalize font-semibold text-slate-200">{rec.importance}</span>
                  </div>
                </div>

                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                    isReady ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  }`}
                >
                  {isReady ? "Ready to Learn" : "Blocked by Prerequisites"}
                </span>
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Current: <strong className="text-slate-200 tabular-nums">{rec.current_mastery}%</strong></span>
                  <span>Required: <strong className="text-amber-400 tabular-nums">{rec.required_mastery}%</strong></span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${isReady ? "bg-amber-500" : "bg-slate-600"}`}
                    style={{ width: `${Math.min(100, (rec.current_mastery / rec.required_mastery) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                <button
                  onClick={() => navigate("/tutor", { state: { skill_id: rec.skill_id } })}
                  className="text-slate-400 hover:text-slate-200 flex items-center gap-1 font-medium"
                >
                  <Bot className="w-3.5 h-3.5 text-blue-400" />
                  <span>Ask AI Tutor</span>
                </button>

                <Link
                  to="/assessment"
                  state={{ skill_id: rec.skill_id }}
                  className="text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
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
