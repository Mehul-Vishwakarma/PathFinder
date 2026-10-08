import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { LearnerProvider, useLearner } from "./LearnerContext";
import { appRoutes } from "./routes";
import Login from "../pages/Login";
import ForgotPassword from "../pages/ForgotPassword";
import ResetPassword from "../pages/ResetPassword";
import Landing from "../pages/Landing";
import Demo from "../pages/Demo";
import { RouteMeta } from "../components/common/RouteMeta";
import type { JSX } from "react";

/** Phase 10R.4: learner-scoped pages require a bearer token. */
function RequireAuth({ children }: { children: JSX.Element }) {
  const { isAuthenticated } = useLearner();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

/**
 * Public root. Unauthenticated visitors get the landing page; authenticated
 * users are sent straight to the app (no loop — /dashboard is the index).
 */
function PublicRoot() {
  const { isAuthenticated } = useLearner();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return (
    <>
      <RouteMeta
        path="/"
        title="PathFinder"
        description="PathFinder analyzes your career goal, current skills, and skill gaps to build a prerequisite-aware learning path with assessments, mastery tracking, and an AI tutor — adapting as you grow."
      />
      <Landing />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LearnerProvider>
        <Routes>
          <Route path="/" element={<PublicRoot />} />
          <Route
            path="/login"
            element={
              <>
                <RouteMeta
                  path="/login"
                  title="Sign in"
                  description="Sign in to PathFinder to continue your personalized learning path — your skill gaps, roadmap, and progress are waiting."
                />
                <Login />
              </>
            }
          />
          {/* Password reset is public: the emailed token IS the credential,
              so these routes must not sit behind RequireAuth. */}
          <Route
            path="/forgot-password"
            element={
              <>
                <RouteMeta
                  path="/forgot-password"
                  title="Reset your password"
                  description="Request a single-use password reset link for your PathFinder account."
                />
                <ForgotPassword />
              </>
            }
          />
          {/* Noindex: the page is only reachable with a one-time token in the
              URL, so it can never hold indexable content. */}
          <Route
            path="/reset-password"
            element={
              <>
                <RouteMeta path="/reset-password" title="Set a new password" noindex />
                <ResetPassword />
              </>
            }
          />
          <Route
            path="/demo"
            element={
              <>
                <RouteMeta
                  path="/demo"
                  title="Interactive demo"
                  description="Explore PathFinder with a pre-configured learner: skill-gap analysis, a prerequisite-aware roadmap, assessments, mastery tracking, and an AI tutor."
                />
                <Demo />
              </>
            }
          />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            {/* App screens carry no public content — keep them out of the index. */}
            <Route path="/app" element={<Navigate to="/dashboard" replace />} />
            {appRoutes.map(({ path, component: Page, label }) => (
              <Route
                key={path}
                path={path}
                element={
                  <>
                    <RouteMeta path={path} title={label} noindex />
                    <Page />
                  </>
                }
              />
            ))}
            {/* Unknown paths fall back to the dashboard rather than a blank screen. */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </LearnerProvider>
    </BrowserRouter>
  );
}
