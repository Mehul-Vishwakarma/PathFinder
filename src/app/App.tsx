import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { LearnerProvider, useLearner } from "./LearnerContext";
import { appRoutes } from "./routes";
import Login from "../pages/Login";
import ForgotPassword from "../pages/ForgotPassword";
import ResetPassword from "../pages/ResetPassword";
import Landing from "../pages/Landing";
import Demo from "../pages/Demo";
import Hire from "../pages/Hire";
import { RouteMeta } from "../components/common/RouteMeta";
import type { JSX } from "react";

function RequireAuth({ children }: { children: JSX.Element }) {
  const { isAuthenticated, isLoading } = useLearner();
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-200 font-medium">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <span>Loading PathFinder workspace...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function PublicRoot() {
  const { isAuthenticated } = useLearner();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return (
    <>
      <RouteMeta
        path="/"
        title="PathFinder"
        description="PathFinder analyzes your career goal, current skills, and skill gaps to build a prerequisite-aware learning path with assessments, mastery tracking, and an AI tutor - adapting as you grow."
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
                  title="Sign in - PathFinder"
                  description="Sign in to PathFinder to continue your personalized learning path - your skill gaps, roadmap, and progress are waiting."
                />
                <Login />
              </>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <>
                <RouteMeta
                  path="/forgot-password"
                  title="Reset your password - PathFinder"
                  description="Request a single-use password reset link for your PathFinder account."
                />
                <ForgotPassword />
              </>
            }
          />
          <Route
            path="/reset-password"
            element={
              <>
                <RouteMeta path="/reset-password" title="Set a new password - PathFinder" noindex />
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
                  title="Interactive Demo - PathFinder"
                  description="Explore PathFinder with a pre-configured learner: skill-gap analysis, a prerequisite-aware roadmap, assessments, mastery tracking, and an AI tutor."
                />
                <Demo />
              </>
            }
          />
          <Route
            path="/hire"
            element={
              <>
                <RouteMeta
                  path="/hire"
                  title="Hire Mehul Vishwakarma - Software Engineer (AI/ML)"
                  description="Mehul Vishwakarma builds production AI systems with Python, FastAPI, React, and the Gemini API. Available for freelance now and full-time roles from 2027."
                />
                <Hire />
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
            <Route path="/app" element={<Navigate to="/dashboard" replace />} />
            {appRoutes.map(({ path, component: Page, label }) => (
              <Route
                key={path}
                path={path}
                element={
                  <>
                    <RouteMeta path={path} title={`${label} - PathFinder`} noindex />
                    <Page />
                  </>
                }
              />
            ))}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </LearnerProvider>
    </BrowserRouter>
  );
}
