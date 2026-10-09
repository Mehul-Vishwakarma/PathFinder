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
 * Parsing uses real POST /api/profile/extract. This modal is INITIAL CAPTURE
 * only — it shows the detected values and persists them to the account
 * (PATCH /api/profile/me); Set Goal is the single place they are edited.
 * Falls back to local values if the backend is unreachable.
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

  async function handleConfirm() {
    const career = detectedCareer.trim() || targetCareer;
    try {
      // Persist the captured goal to the account so it survives logout and is
      // the same source of truth Set Goal edits.
      const updated = await api.updateGoal({
        target_career: career,
        hours_per_week: detectedHours,
      });
      setTargetCareer(updated.target_career);
      setHoursPerWeek(updated.hours_per_week);
    } catch {
      // Best-effort: onboarding must never block. Keep the values locally;
      // Set Goal re-saves if this failed.
      setTargetCareer(career);
      setHoursPerWeek(detectedHours);
    }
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
      className="pf-fade-in"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(8, 15, 30, 0.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div className="card pf-scale-in" style={{ maxWidth: 640, width: "100%" }}>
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

        <div key={step} className="pf-fade-up">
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
              <div className="form-field">
                <span className="metric__label">Target career</span>
                <div className="badge badge--neutral">{detectedCareer}</div>
              </div>
              <div className="form-field">
                <span className="metric__label">Hours per week</span>
                <div className="badge badge--neutral">{detectedHours} h/week</div>
              </div>
            </div>
            <p className="subtle" style={{ marginTop: 10 }}>
              We'll save this to your account — change it any time from Set Goal.
            </p>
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
    </div>
  );
}
