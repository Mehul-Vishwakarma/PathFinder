import { RefreshCw, Target } from "lucide-react";
import { PageHeader } from "../common/PageHeader";

interface DashboardHeaderProps {
  /** Canonical career name returned by the backend, when available. */
  career: string | null;
  learnerId: number;
  hoursPerWeek: number;
  refreshing: boolean;
  onRefresh: () => void;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Welcome / learner context strip — demo-port (2): greeting + goal card
 * inspired by demo DashboardPage, but every value still comes from backend
 * props (career, learnerId, hoursPerWeek). No mock names or fake readiness.
 */
export function DashboardHeader({
  career,
  learnerId,
  hoursPerWeek,
  refreshing,
  onRefresh,
}: DashboardHeaderProps) {
  return (
    <PageHeader
      eyebrow="Your learning journey"
      title={`${greeting()} — Learner #${learnerId}`}
      description={
        career
          ? `Your personalized path toward ${career}.`
          : "Your personalized learning journey."
      }
      actions={
        <>
          <span
            className="badge badge--neutral"
            title="Target career from backend recalculate"
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Target size={13} aria-hidden />
            {career ?? "No goal set"}
          </span>
          <span className="badge badge--neutral">{hoursPerWeek} h/week</span>
          <button
            type="button"
            className="button button--secondary"
            onClick={onRefresh}
            disabled={refreshing}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <RefreshCw size={14} aria-hidden />
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </>
      }
    />
  );
}
