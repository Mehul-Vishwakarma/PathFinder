import { Award, BarChart3, Clock3, Flame } from "lucide-react";
import { StatCard } from "../common/StatCard";
import { formatHours, formatPercent } from "../../utils/format";
import type { Dashboard } from "../../types/api";

/**
 * Summary cards — demo-port (2): icon KPI styling inspired by demo
 * DashboardPage (Overall Progress / Skills Mastered / Streak). Every value
 * comes straight from GET /api/progress/dashboard/{learner_id} — no derived
 * percentages, no mock counts.
 */
export function SummaryCards({ data }: { data: Dashboard }) {
  const mastery = Array.isArray(data.skill_mastery) ? data.skill_mastery : [];
  const tracked = mastery.length;
  const atTarget = mastery.filter((s) => s.status === "ready").length;

  return (
    <div className="grid grid--4">
      <div style={{ position: "relative" }}>
        <span
          aria-hidden
          style={{ position: "absolute", top: 14, right: 14, opacity: 0.55 }}
        >
          <BarChart3 size={18} />
        </span>
        <StatCard
          label="Overall progress"
          value={formatPercent(data.overall_progress)}
          hint={
            data.total_resources > 0
              ? `${data.completed_resources} of ${data.total_resources} resources completed`
              : "No resources started yet"
          }
        />
      </div>
      <div style={{ position: "relative" }}>
        <span
          aria-hidden
          style={{ position: "absolute", top: 14, right: 14, opacity: 0.55 }}
        >
          <Award size={18} />
        </span>
        <StatCard
          label="Skills at target"
          value={tracked > 0 ? `${atTarget}/${tracked}` : "—"}
          hint={
            tracked > 0
              ? `${tracked - atTarget} still below target mastery`
              : "No mastery recorded yet"
          }
        />
      </div>
      <div style={{ position: "relative" }}>
        <span
          aria-hidden
          style={{ position: "absolute", top: 14, right: 14, opacity: 0.55 }}
        >
          <Clock3 size={18} />
        </span>
        <StatCard
          label="Time remaining"
          value={formatHours(data.estimated_time_remaining)}
          hint="Estimated hours across unfinished resources"
        />
      </div>
      <div style={{ position: "relative" }}>
        <span
          aria-hidden
          style={{ position: "absolute", top: 14, right: 14, opacity: 0.55 }}
        >
          <Flame size={18} />
        </span>
        <StatCard
          label="In progress"
          value={data.in_progress_resources}
          hint={`${data.not_started_resources} not started`}
        />
      </div>
    </div>
  );
}
