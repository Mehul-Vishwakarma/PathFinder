import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Search, Target } from "lucide-react";
import { useLearner } from "../app/LearnerContext";
import { PageHeader } from "../components/common/PageHeader";
import { ApiError, api } from "../services/api";
import { humanizeCareerId } from "../utils/format";

const POPULAR = ["genai_engineer", "ml_engineer", "data_scientist", "backend_developer"];

/**
 * The single place a goal is edited. Saving persists the career and study
 * hours to the authenticated account (PATCH /api/profile/me), so the choice
 * survives logout/another browser instead of living only in localStorage.
 */
export default function SetGoal() {
  const { targetCareer, hoursPerWeek, setTargetCareer, setHoursPerWeek } =
    useLearner();
  const navigate = useNavigate();
  const [role, setRole] = useState(targetCareer);
  const [hours, setHours] = useState(hoursPerWeek);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!role.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.updateGoal({
        target_career: role.trim(),
        hours_per_week: hours,
      });
      // Reflect exactly what the server stored (canonical career id).
      setTargetCareer(updated.target_career);
      setHoursPerWeek(updated.hours_per_week);
      setSaved(true);
      window.setTimeout(() => navigate("/dashboard"), 600);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 400
          ? "That role isn't in the catalog yet. Pick one of the suggested roles."
          : err instanceof ApiError && (err.kind === "network" || err.kind === "timeout")
            ? "We couldn't reach PathFinder. Check your connection and try again."
            : "We couldn't save your goal. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Your target"
        title="Set Your Goal"
        description="Tell us your dream role so the backend can build the right learning path. Saved to your account."
      />
      <div className="card" style={{ maxWidth: 640 }}>
        <div className="form-field">
          <span className="metric__label">Dream role</span>
          <div style={{ position: "relative" }}>
            <Search
              size={16}
              aria-hidden
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                opacity: 0.5,
              }}
            />
            <input
              className="input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. genai_engineer"
              style={{ paddingLeft: 32, width: "100%" }}
            />
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <span className="subtle" style={{ fontSize: "0.8rem" }}>
              Popular:
            </span>
            {POPULAR.map((id) => (
              <button
                key={id}
                type="button"
                className="chip chip--button"
                onClick={() => setRole(id)}
              >
                {humanizeCareerId(id)}
              </button>
            ))}
          </div>
        </div>

        <div className="form-field" style={{ marginTop: 12 }}>
          <span className="metric__label">Hours per week</span>
          <input
            className="input"
            type="number"
            min={1}
            max={168}
            value={hours}
            onChange={(e) => setHours(Number(e.target.value) || 1)}
          />
        </div>

        {error != null && (
          <p role="alert" className="auth__error" style={{ marginTop: 12 }}>
            {error}
          </p>
        )}

        <div className="row" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button"
            onClick={handleSave}
            disabled={!role.trim() || busy}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            {busy ? (
              <>
                <Loader2 size={14} className="auth__spinner" aria-hidden /> Saving…
              </>
            ) : (
              <>
                <Target size={14} aria-hidden /> Save goal
              </>
            )}
          </button>
          {saved ? (
            <span className="badge badge--success" role="status">
              Saved to your account — returning to dashboard…
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
}
