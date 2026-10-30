import { useEffect, useState } from "react";
import { useLearner } from "../app/LearnerContext";
import api from "../services/api";
import type { Roadmap as RoadmapType } from "../types/api";
import { CheckCircle, Clock, Lock, Play, Sparkles, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";

export default function Roadmap() {
  const { learner, refreshLearnerData } = useLearner();
  const [roadmapData, setRoadmapData] = useState<RoadmapType | null>(null);
  const [loading, setLoading] = useState(true);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const fetchRoadmap = async () => {
    setLoading(true);
    try {
      const pathRes = await api.generatePath({
        current_skills: {},
        target_career: learner?.target_career || "genai_engineer",
        hours_per_week: learner?.hours_per_week || 10,
      });
      setRoadmapData(pathRes.roadmap);
    } catch (err) {
      console.error("Failed to load roadmap:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoadmap();
  }, [learner?.target_career, learner?.hours_per_week]);

  const handleCompleteResource = async (resourceId: string) => {
    if (!learner) return;
    setCompletingId(resourceId);
    try {
      await api.completeResource({ learner_id: learner.learner_id, resource_id: resourceId });
      await refreshLearnerData();
      await fetchRoadmap();
    } catch (err) {
      console.error("Failed to complete resource:", err);
    } finally {
      setCompletingId(null);
    }
  };

  if (loading || !roadmapData) {
    return (
      <div className="p-12 text-center text-[var(--text-muted)] flex items-center justify-center gap-3">
        <div className="w-5 h-5 border-2 border-[var(--accent-gold)] border-t-transparent rounded-full animate-spin" />
        <span>Generating adaptive prerequisite roadmap...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight">{roadmapData.title}</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Prerequisite-aware roadmap · Estimated <strong className="text-[var(--accent-gold)]">{roadmapData.total_estimated_hours} Hours</strong> (~{roadmapData.estimated_weeks} Weeks at {learner?.hours_per_week || 10}h/wk)
            </p>
          </div>
          <Link
            to="/assessment"
            className="px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] text-[var(--text-main)] font-bold text-xs rounded-xl transition-colors shadow-lg shadow-[var(--accent-gold)]/10 shrink-0"
          >
            Take Skill Assessment
          </Link>
        </div>
      </div>

      {/* Multi-Phase Roadmap Timeline */}
      <div className="space-y-8">
        {roadmapData.phases.map((phase, pIdx) => (
          <div key={phase.id} className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--border-color)]">
              <div>
                <div className="text-[10px] font-mono font-semibold text-[var(--accent-gold)] uppercase tracking-wider">
                  Phase {pIdx + 1}
                </div>
                <h2 className="text-xl font-bold text-[var(--text-main)]">{phase.title}</h2>
                <p className="text-[10px] text-[var(--text-muted)] mt-1">{phase.description}</p>
              </div>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)] text-[10px] text-[var(--text-muted)] shrink-0">
                <Clock className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                <span>Est. {phase.estimated_hours} Hours</span>
              </div>
            </div>

            {/* Skills in Phase */}
            <div className="space-y-4">
              {phase.skills.map((s) => {
                const isReady = s.status === "ready";
                return (
                  <div
                    key={s.skill_id}
                    className="p-4 rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-color)] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {isReady ? (
                          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-[var(--accent-gold)]/70 shrink-0" />
                        )}
                        <span className="text-base font-semibold text-[var(--text-main)]">{s.skill}</span>
                      </div>
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded font-medium ${
                          isReady ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-[var(--accent-gold)]/10 text-[var(--accent-gold)] border border-[var(--accent-gold)]/20"
                        }`}
                      >
                        {isReady ? "Ready to Master" : "Blocked by Prerequisites"}
                      </span>
                    </div>

                    {/* Resources */}
                    {s.resources && s.resources.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <div className="text-[10px] font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                          <span>Curated Study Resources:</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {s.resources.map((res) => (
                            <div
                              key={res.id}
                              className="p-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] flex flex-col justify-between gap-2"
                            >
                              <div>
                                <div className="text-[10px] font-bold text-[var(--text-main)]">{res.title}</div>
                                <p className="text-[10px] text-[var(--text-muted)] line-clamp-2 mt-1">{res.description}</p>
                              </div>

                              <div className="flex items-center justify-between pt-2 text-[10px] border-t border-[var(--border-color)]/80">
                                <span className="text-[var(--text-muted)] capitalize">{res.type} · {res.estimated_hours}h</span>
                                <button
                                  onClick={() => handleCompleteResource(res.id)}
                                  disabled={completingId === res.id}
                                  className="px-2.5 py-1 bg-[var(--accent-gold)]/10 hover:bg-[var(--accent-gold)]/20 text-[var(--accent-gold)] border border-[var(--accent-gold)]/20 font-medium rounded text-[10px] transition-colors flex items-center gap-1"
                                  aria-label={`Mark ${res.title} as complete`}
                                >
                                  <Play className="w-3 h-3" />
                                  <span>{completingId === res.id ? "Saving..." : "Mark Complete"}</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Phase Milestone */}
            <div className="p-4 rounded-xl bg-[var(--accent-gold)]/5 border border-[var(--accent-gold)]/20 flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-[var(--accent-gold)] shrink-0" />
              <div>
                <div className="text-[10px] font-bold text-[var(--accent-gold)]">Phase Milestone: {phase.milestone.title}</div>
                <div className="text-[10px] text-[var(--accent-gold)]/80 mt-0.5">{phase.milestone.description}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
