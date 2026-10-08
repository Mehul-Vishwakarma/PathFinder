import { useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { DemoBanner } from "./DemoBanner";
import { ErrorBoundary } from "../common/ErrorBoundary";
import { useLearner } from "../../app/LearnerContext";
import { OnboardingModal } from "../onboarding/OnboardingModal";
import { api } from "../../services/api";
import { useAsync } from "../../hooks/useAsync";
import type { HealthResponse } from "../../types/api";

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/roadmap": "Roadmap",
  "/skills": "Skills",
  "/assessment": "Assessment",
  "/tutor": "AI Tutor",
  "/set-goal": "Set Goal",
};

/**
 * Persistent shell: sidebar + header + routed content. Connectivity is proven
 * by a real /health request, not by a hardcoded label.
 */
export function AppShell() {
  const location = useLocation();
  const { isDemoMode } = useLearner();
  const health = useAsync<HealthResponse>(
    useCallback((signal: AbortSignal) => api.getHealth(signal), []),
    [],
  );

  const title = TITLES[location.pathname] ?? "PathFinder";
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Sidebar />
      <div className="app-main">
        {isDemoMode && <DemoBanner />}
        <Header title={title} health={health} />
        <main className="content" id="main-content">
          {/* Scoped boundary: a render error in one page leaves the shell usable. */}
          <ErrorBoundary key={location.pathname} scope={title}>
            {/* Subtle route entrance (opacity/4px, 200ms). Remounts per path
                via key; routing, auth and layouts are untouched. */}
            <div key={location.pathname} className="pf-page">
              <Outlet />
            </div>
          </ErrorBoundary>
        </main>
        <OnboardingModal />
      </div>
    </div>
  );
}
