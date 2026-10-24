import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLearner } from "../app/LearnerContext";
import { Target, Clock, Award, Check, ArrowRight } from "lucide-react";

export default function SetGoal() {
  const { learner, updateGoal } = useLearner();
  const navigate = useNavigate();

  const [targetCareer, setTargetCareer] = useState(learner?.target_career || "genai_engineer");
  const [goalDesc, setGoalDesc] = useState(learner?.goal || "");
  const [experienceLevel, setExperienceLevel] = useState(learner?.experience_level || "Intermediate");
  const [hoursPerWeek, setHoursPerWeek] = useState(learner?.hours_per_week || 10);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);

    try {
      await updateGoal({
        target_career: targetCareer,
        goal_description: goalDesc,
        experience_level: experienceLevel,
        hours_per_week: hoursPerWeek,
      });

      setSaved(true);
      setTimeout(() => navigate("/dashboard"), 1200);
    } catch (err) {
      console.error("Error updating goal:", err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-2xl mx-auto animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Edit Career Goal & Preferences</h1>
        <p className="text-sm text-slate-400 mt-1">
          Updating your target career or weekly study hours will automatically recalculate your skill gaps and roadmap.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
        {saved && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>Goal updated! Recalculating roadmap and redirecting...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Career Role</label>
            <div className="relative">
              <Target className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <select
                value={targetCareer}
                onChange={(e) => setTargetCareer(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
              >
                <option value="genai_engineer">GenAI Engineer</option>
                <option value="ai_engineer">AI Engineer</option>
                <option value="ml_engineer">ML Engineer</option>
                <option value="data_scientist">Data Scientist</option>
                <option value="backend_developer">Backend Developer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Personal Goal Description</label>
            <textarea
              rows={3}
              value={goalDesc}
              onChange={(e) => setGoalDesc(e.target.value)}
              placeholder="e.g. Master RAG architectures and multi-agent workflows to transition into AI consulting."
              className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Experience Level</label>
              <div className="relative">
                <Award className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Weekly Study Time (Hours)</label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="number"
                  min="2"
                  max="60"
                  value={hoursPerWeek}
                  onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-sm transition-colors shadow-lg shadow-amber-500/10 flex items-center gap-2"
            >
              <span>{saving ? "Saving Changes..." : "Save Goal & Recalculate Path"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
