import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { LearnerProvider, useLearner } from "./LearnerContext";
import { appRoutes } from "./routes";
import Login from "../pages/Login";
import ForgotPassword from "../pages/ForgotPassword";
import ResetPassword from "../pages/ResetPassword";
import Landing from "../pages/Landing";
import Demo from "../pages/Demo";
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
  return <Landing />;
}

export default function App() {
  return (
    <BrowserRouter>
      <LearnerProvider>
        <Routes>
          <Route path="/" element={<PublicRoot />} />
          <Route path="/login" element={<Login />} />
          {/* Password reset is public: the emailed token IS the credential,
              so these routes must not sit behind RequireAuth. */}
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/demo" element={<Demo />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route path="/app" element={<Navigate to="/dashboard" replace />} />
            {appRoutes.map(({ path, component: Page }) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            {/* Unknown paths fall back to the dashboard rather than a blank screen. */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </LearnerProvider>
    </BrowserRouter>
  );
}
