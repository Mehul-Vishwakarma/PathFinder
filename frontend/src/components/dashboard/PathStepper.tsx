import { Link } from "react-router-dom";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { humanizeSkillId } from "../../utils/format";
import type { AdaptationResult } from "../../types/api";

interface PathStepperProps {
  path: AdaptationResult | null;
}

/**
 * Demo-port (2): "Your Learning Path" horizontal stepper inspired by demo
 * DashboardPage roadmapStages. Phases/skills come from POST
 * /api/adaptation/recalculate — first phase is current, rest upcoming.
 * No mock stage names.
 */
export function PathStepper({ path }: PathStepperProps) {
  const phases =
    path?.roadmap && Array.isArray(path.roadmap.phases)
      ? path.roadmap.phases
      : [];
  if (phases.length === 0) return null;

  const visible = phases.slice(0, 5);

  return (
    <section className="card" aria-labelledby="path-stepper-title">
      <div className="section-header">
        <div>
          <div className="card__title" id="path-stepper-title">
            Your Learning Path
          </div>
          <div className="card__subtitle">
            {path?.roadmap?.total_estimated_hours != null
              ? `${path.roadmap.total_estimated_hours}h total${path.roadmap.estimated_weeks != null ? ` · ~${path.roadmap.estimated_weeks} weeks` : ""}`
              : "Phases from your current recalculation."}
          </div>
        </div>
        <Link
          to="/roadmap"
          className="button button--secondary button--small"
          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
        >
          View Full Roadmap <ChevronRight size={14} aria-hidden />
        </Link>
      </div>

      <div className="timeline" role="list">
        {visible.map((phase, index) => {
          const isCurrent = index === 0;
          const skills = Array.isArray(phase.skills) ? phase.skills : [];
          const label =
            phase.description ||
            skills
              .slice(0, 2)
              .map((s) => humanizeSkillId(s.skill_id ?? s.skill))
              .join(" + ") ||
            `Phase ${phase.id ?? index + 1}`;
          return (
            <div
              key={phase.id ?? index}
              role="listitem"
              className={`timeline-step${isCurrent ? " timeline-step--current" : ""}`}
              title={label}
            >
              <span
                className={`timeline-dot${isCurrent ? " timeline-dot--current" : ""}`}
                aria-hidden
              >
                {isCurrent ? (
                  <span style={{ fontSize: "0.7rem" }}>{index + 1}</span>
                ) : (
                  <CheckCircle2 size={14} aria-hidden />
                )}
              </span>
              <span className="timeline-label">
                <span className="timeline-phase">
                  {label.length > 28 ? `${label.slice(0, 28)}…` : label}
                </span>
                <span className="subtle" style={{ fontSize: "0.76rem" }}>
                  {skills.length} skill{skills.length === 1 ? "" : "s"}
                  {isCurrent ? " · current" : ""}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
