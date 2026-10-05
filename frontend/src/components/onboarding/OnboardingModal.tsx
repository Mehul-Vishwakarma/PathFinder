import { useState } from "react";
import { Compass, Sparkles } from "lucide-react";
import { useLearner } from "../../app/LearnerContext";
import { api } from "../../services/api";

const STORAGE_KEY = "pathfinder.onboarded";

export function isOnboarded(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markOnboarded(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* ignore */
  }
}

type Step = "input" | "working" | "confirm";

/**
 * Demo-port (5): onboarding modal inspired by demo OnboardingModal.
 * Difference: parsing uses real POST /api/profile/extract; the modal only
 * writes targetCareer/hoursPerWeek into LearnerContext (backend stays source
 * of gaps/roadmap). Falls back to local parse if backend is unreachable.
 */
export function OnboardingModal() {
  const { targetCareer, hoursPerWeek, setTargetCareer, setHoursPerWeek } =
    useLearner();
  const [open, setOpen] = useState(() => !isOnboarded());
  const [step, setStep] = useState<Step>("input");
  const [goalText, setGoalText] = useState(
    "I want to become a GenAI Engineer in six months. I know Python and basic ML. I can study 10 hours a week.",
  );
  const [detectedCareer, setDetectedCareer] = useState(targetCareer);
  const [detectedHours, setDetectedHours] = useState(hoursPerWeek);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleAnalyze() {
    setStep("working");
    setError(null);
    try {
      const res = await api.extractProfile(goalText);
      const career =
        res.profile.target_career?.trim() || targetCareer || "genai_engineer";
      const hours =
        typeof res.profile.hours_per_week === "number" &&
        res.profile.hours_per_week > 0
          ? res.profile.hours_per_week
          : hoursPerWeek;
      setDetectedCareer(career);
      setDetectedHours(hours);
      setStep("confirm");
    } catch (err) {
      // Offline fallback: keep typed values, still let user confirm.
      setDetectedCareer(targetCareer);
      setDetectedHours(hoursPerWeek);
      setError(
        err instanceof Error
          ? `${err.message} — you can still confirm and edit later in Set Goal.`
          : "Backend unreachable — you can still confirm and edit later.",
      );
      setStep("confirm");
    }
  }

  function handleConfirm() {
    setTargetCareer(detectedCareer);
    setHoursPerWeek(detectedHours);
    markOnboarded();
    setOpen(false);
  }

  function handleSkip() {
    markOnboarded();
    setOpen(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Set your learning goal"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(6, 10, 18, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div className="card" style={{ maxWidth: 640, width: "100%" }}>
        <div className="section-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              aria-hidden
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: "var(--pf-primary-soft)",
                color: "var(--pf-primary)",
                border: "1px solid var(--pf-primary-line)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Compass size={16} />
            </span>
            <div>
              <div className="card__title">Set your goal</div>
              <div className="card__subtitle">
                {step === "confirm"
                  ? "Step 2 of 2 · Confirm"
                  : "Step 1 of 2 · Describe your goal"}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={handleSkip}
          >
            Skip
          </button>
        </div>

        {step === "input" && (
          <>
            <label className="form-field">
              <span className="metric__label">Your goal in plain words</span>
              <textarea
                className="input composer__input"
                value={goalText}
                onChange={(e) => setGoalText(e.target.value)}
                rows={4}
              />
            </label>
            <div className="row" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="button"
                onClick={handleAnalyze}
                disabled={!goalText.trim()}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Sparkles size={14} aria-hidden /> Analyze goal
              </button>
            </div>
          </>
        )}

        {step === "working" && <p className="muted">Understanding your goal…</p>}

        {step === "confirm" && (
          <>
            {error ? (
              <div className="notice notice--error" role="alert">
                {error}
              </div>
            ) : null}
            <div className="form-grid" style={{ marginTop: error ? 12 : 0 }}>
              <label className="form-field">
                Target career (id)
                <input
                  className="input"
                  value={detectedCareer}
                  onChange={(e) => setDetectedCareer(e.target.value)}
                />
              </label>
              <label className="form-field">
                Hours per week
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={detectedHours}
                  onChange={(e) =>
                    setDetectedHours(Number(e.target.value) || hoursPerWeek)
                  }
                />
              </label>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="button"
                onClick={handleConfirm}
              >
                Confirm & start
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setStep("input")}
              >
                Back
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
