import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useLearner } from "../app/LearnerContext";
import api from "../services/api";
import type { AssessmentStartResponse, AssessmentResult } from "../types/api";
import { CheckCircle2, XCircle, ArrowRight, RotateCcw, Award, CheckSquare, Sparkles } from "lucide-react";

export default function Assessment() {
  const { learner, triggerAdaptation } = useLearner();
  const location = useLocation();
  const navigate = useNavigate();

  const preselectedSkill = location.state?.skill_id || "llm_fundamentals";

  const [selectedSkill, setSelectedSkill] = useState<string>(preselectedSkill);
  const [assessmentSession, setAssessmentSession] = useState<AssessmentStartResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<AssessmentResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const availableSkills = [
    { id: "python", name: "Python Core & Syntax" },
    { id: "machine_learning", name: "Machine Learning Fundamentals" },
    { id: "llm_fundamentals", name: "LLM Concepts & Architectures" },
    { id: "prompt_engineering", name: "Prompt Engineering & In-Context Learning" },
    { id: "llm_apis", name: "LLM APIs & Provider SDKs" },
    { id: "embeddings", name: "Vector Embeddings & Semantic Search" },
    { id: "vector_databases", name: "Vector Databases & Indexing" },
    { id: "rag_fundamentals", name: "RAG Systems & Retrieval Pipelines" },
    { id: "ai_agents", name: "AI Agents & Multi-Step Workflows" },
    { id: "fastapi", name: "FastAPI & Modern Web Services" },
  ];

  const handleStartAssessment = async (skillId: string) => {
    if (!learner) return;
    setLoading(true);
    setResult(null);
    setAnswers({});
    try {
      const session = await api.startAssessment({
        learner_id: learner.learner_id,
        skill_id: skillId,
        num_questions: 5,
        target_career: learner.target_career || "genai_engineer",
      });
      setAssessmentSession(session);
    } catch (err) {
      console.error("Error starting assessment:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (preselectedSkill) {
      handleStartAssessment(preselectedSkill);
    }
  }, [preselectedSkill]);

  const handleSelectOption = (questionId: string, index: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: index }));
  };

  const handleSubmit = async () => {
    if (!assessmentSession || !learner) return;
    setSubmitting(true);

    const answerPayload = Object.entries(answers).map(([qId, idx]) => ({
      question_id: qId,
      selected_index: idx,
    }));

    try {
      const res = await api.submitAssessment({
        assessment_id: assessmentSession.assessment_id,
        answers: answerPayload,
        target_career: learner.target_career || "genai_engineer",
        hours_per_week: learner.hours_per_week || 10,
      });

      setResult(res);
      if (res.adaptation) {
        triggerAdaptation(res.adaptation);
      }
    } catch (err) {
      console.error("Error submitting assessment:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const formattedSkillName = selectedSkill
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return (
    <div className="space-y-8 max-w-4xl mx-auto animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Skill Assessment & Verification</h1>
        <p className="text-sm text-slate-400 mt-1">
          Take server-evaluated skill checks to verify mastery gains and recalculate your adaptive roadmap in real time.
        </p>
      </div>

      {/* Skill Selector */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-200">Select Skill to Assess:</span>
        </div>

        <select
          value={selectedSkill}
          onChange={(e) => {
            setSelectedSkill(e.target.value);
            handleStartAssessment(e.target.value);
          }}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
        >
          {availableSkills.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Assessment Body */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-3">
          <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <span>Generating assessment questions for {formattedSkillName}...</span>
        </div>
      ) : result ? (
        /* Results View */
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
            <div>
              <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Assessment Complete</div>
              <h2 className="text-2xl font-bold text-white mt-1">{formattedSkillName} Results</h2>
            </div>

            <div className="flex items-center gap-4 text-center">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-xs text-slate-400">Score</div>
                <div className="text-xl font-bold text-amber-400 tabular-nums">{result.percentage}%</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-xs text-slate-400">New Mastery</div>
                <div className="text-xl font-bold text-emerald-400 tabular-nums">{result.new_mastery}%</div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3 text-xs text-emerald-300">
            <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              Mastery increased from <strong>{result.previous_mastery}%</strong> to <strong>{result.new_mastery}%</strong>! Your roadmap has been automatically recalculated.
            </span>
          </div>

          {/* Detailed Question Feedback */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-200">Question Feedback:</h3>
            {result.feedback.map((fb, idx) => (
              <div
                key={fb.question_id}
                className={`p-4 rounded-xl border space-y-2 ${
                  fb.correct ? "bg-slate-950/60 border-emerald-500/30" : "bg-slate-950/60 border-rose-500/30"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    {fb.correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span className="text-slate-200">Question {idx + 1}</span>
                  </div>
                  <span className={fb.correct ? "text-emerald-400" : "text-rose-400"}>
                    {fb.correct ? "Correct" : "Incorrect"}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed pt-1">{fb.explanation}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            <button
              onClick={() => handleStartAssessment(selectedSkill)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retake Assessment
            </button>

            <button
              onClick={() => navigate("/roadmap")}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-1.5 shadow-lg shadow-amber-500/10"
            >
              <span>View Updated Roadmap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : assessmentSession ? (
        /* Questions Active Session */
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Assessment In Progress</div>
              <h2 className="text-xl font-bold text-white mt-0.5">{formattedSkillName}</h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {Object.keys(answers).length} of {assessmentSession.questions.length} Answered
            </span>
          </div>

          <div className="space-y-6">
            {assessmentSession.questions.map((q, qIdx) => (
              <div key={q.question_id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                <div className="text-sm font-semibold text-slate-100">
                  {qIdx + 1}. {q.question}
                </div>

                <div className="space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = answers[q.question_id] === oIdx;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => handleSelectOption(q.question_id, oIdx)}
                        className={`w-full text-left p-3 rounded-lg text-xs transition-all flex items-center gap-3 border ${
                          isSelected
                            ? "bg-amber-500/15 border-amber-500/40 text-amber-200 font-semibold"
                            : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected ? "border-amber-400 bg-amber-500" : "border-slate-600"
                          }`}
                        >
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                        </div>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end">
            <button
              onClick={handleSubmit}
              disabled={submitting || Object.keys(answers).length < assessmentSession.questions.length}
              className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl text-sm transition-colors shadow-lg shadow-amber-500/10 flex items-center gap-2"
            >
              <span>{submitting ? "Evaluating..." : "Submit Assessment"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
