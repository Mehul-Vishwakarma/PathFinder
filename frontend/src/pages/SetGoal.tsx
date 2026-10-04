import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Target } from "lucide-react";
import { useLearner } from "../app/LearnerContext";
import { PageHeader } from "../components/common/PageHeader";
import { humanizeCareerId } from "../utils/format";

const POPULAR = ["genai_engineer", "ml_engineer", "data_scientist", "backend_developer"];

/**
 * Demo-port (5): Set Goal page inspired by demo SetGoalPage.
 * Writes only to LearnerContext (targetCareer/hoursPerWeek); the backend
 * recalculate endpoint remains the source of gaps and roadmap.
 */
export default function SetGoal() {
  const { targetCareer, hoursPerWeek, setTargetCareer, setHoursPerWeek } =
    useLearner();
  const navigate = useNavigate();
  const [role, setRole] = useState(targetCareer);
  const [hours, setHours] = useState(hoursPerWeek);
  const [saved, setSaved] = useState(false);

  function handleSave() {
    if (!role.trim()) return;
    setTargetCareer(role.trim());
    setHoursPerWeek(hours);
    setSaved(true);
    window.setTimeout(() => navigate("/dashboard"), 600);
  }

  return (
    <>
      <PageHeader
        eyebrow="Your target"
        title="Set Your Goal"
        description="Tell us your dream role so the backend can build the right learning path."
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
            value={hours}
            onChange={(e) => setHours(Number(e.target.value) || 1)}
          />
        </div>

        <div className="row" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button"
            onClick={handleSave}
            disabled={!role.trim()}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Target size={14} aria-hidden /> Save goal
          </button>
          {saved ? (
            <span className="badge badge--success" role="status">
              Saved — returning to dashboard…
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
}
