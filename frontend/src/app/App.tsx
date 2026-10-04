import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { LearnerProvider, useLearner } from "./LearnerContext";
import { appRoutes } from "./routes";
import Login from "../pages/Login";
import type { JSX } from "react";

/** Phase 10R.4: learner-scoped pages require a bearer token. */
function RequireAuth({ children }: { children: JSX.Element }) {
  const { isAuthenticated } = useLearner();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <LearnerProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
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
