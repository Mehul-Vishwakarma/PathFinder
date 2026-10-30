import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Compass, Lock, Mail, User as UserIcon, Clock, Target, AlertCircle } from "lucide-react";
import api from "../services/api";
import { useLearner } from "../app/LearnerContext";
import { DEMO_CREDENTIALS } from "../constants/demo";

const fieldClass =
  "w-full pl-9 pr-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-md text-sm text-[var(--text-main)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-gold)] focus-visible:ring-1 focus-visible:ring-[var(--accent-gold)]/40";
const labelClass = "block text-[10px] font-medium text-[var(--text-muted)] mb-1.5";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useLearner();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [targetCareer, setTargetCareer] = useState("genai_engineer");
  const [experienceLevel, setExperienceLevel] = useState("Intermediate");
  const [hoursPerWeek, setHoursPerWeek] = useState(10);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (mode === "login") {
        const res = await api.login({ email, password });
        await login(res.access_token, res.learner_id);
      } else {
        const res = await api.register({
          email,
          password,
          name: name || email.split("@")[0],
          target_career: targetCareer,
          experience_level: experienceLevel,
          hours_per_week: hoursPerWeek,
        });
        await login(res.access_token, res.learner_id);
      }
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Authentication failed. Please check your inputs.");
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemo = () => {
    setMode("login");
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    setError(null);
  };

  const tabClass = (active: boolean) =>
    `flex-1 py-2.5 text-[10px] font-semibold border-b-2 -mb-px transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-gold)]/40 ${
      active
        ? "border-[var(--accent-gold)] text-[var(--text-main)]"
        : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
    }`;

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-[var(--text-main)] font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <Link to="/" className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight text-[var(--text-main)]">
          <span className="w-9 h-9 rounded-md bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 flex items-center justify-center text-[var(--accent-gold)]">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </span>
          <span>PathFinder</span>
        </Link>
        <p className="text-sm text-[var(--text-muted)]">
          {mode === "login"
            ? "Sign in to continue your roadmap"
            : "Create a profile to generate a roadmap"}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-6 pt-2 pb-8 sm:px-10 space-y-6">
          <div className="flex border-b border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={tabClass(mode === "login")}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={tabClass(mode === "register")}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3 py-2 rounded-md bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 text-[var(--accent-gold)] text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-[var(--accent-gold)] shrink-0 mt-px" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            {mode === "register" && (
              <div>
                <label htmlFor="full-name" className={labelClass}>Full name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" aria-hidden="true" />
                  <input
                    id="full-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className={fieldClass}
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className={labelClass}>Email address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={fieldClass}
                />
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <label htmlFor="password" className={`${labelClass} mb-0`}>Password</label>
                {mode === "login" && (
                  <Link to="/forgot-password" className="text-xs text-[var(--accent-gold)] hover:text-[var(--accent-gold)]">
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" aria-hidden="true" />
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={fieldClass}
                />
              </div>
            </div>

            {mode === "register" && (
              <>
                <div>
                  <label htmlFor="target-career" className={labelClass}>Target role</label>
                  <div className="relative">
                    <Target className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" aria-hidden="true" />
                    <select
                      id="target-career"
                      value={targetCareer}
                      onChange={(e) => setTargetCareer(e.target.value)}
                      className={fieldClass}
                    >
                      <option value="genai_engineer">GenAI Engineer</option>
                      <option value="ai_engineer">AI Engineer</option>
                      <option value="ml_engineer">ML Engineer</option>
                      <option value="data_scientist">Data Scientist</option>
                      <option value="backend_developer">Backend Developer</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="experience" className={labelClass}>Experience</label>
                    <select
                      id="experience"
                      value={experienceLevel}
                      onChange={(e) => setExperienceLevel(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-md text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-gold)] focus-visible:ring-1 focus-visible:ring-[var(--accent-gold)]/40"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="hours" className={labelClass}>Hours / week</label>
                    <div className="relative">
                      <Clock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" aria-hidden="true" />
                      <input
                        id="hours"
                        type="number"
                        min="2"
                        max="60"
                        value={hoursPerWeek}
                        onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                        className={fieldClass}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2.5 px-4 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] disabled:opacity-60 disabled:cursor-not-allowed text-[var(--text-main)] font-semibold rounded-md text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)]"
            >
              {isLoading
                ? "Signing in…"
                : mode === "login"
                ? "Sign in"
                : "Create account and build roadmap"}
            </button>
          </form>
        </div>

        <div className="mt-6 border border-dashed border-[var(--border-color)] rounded-lg px-6 py-4 sm:px-8">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <p className="text-[10px] text-[var(--text-muted)]">
                Demo access
              </p>
              <p className="mt-1 font-mono text-[10px] text-[var(--text-main)]">
                {DEMO_CREDENTIALS.email} <span className="text-[var(--text-muted)]">/</span> <span className="text-[var(--text-muted)]">········</span>
              </p>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="px-3 py-1.5 text-[10px] font-medium text-[var(--text-main)] border border-[var(--border-color)] hover:border-[var(--accent-gold)]/60 hover:text-[var(--text-main)] rounded-md transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-gold)]/40"
            >
              Fill demo credentials
            </button>
          </div>
          <p className="mt-2 text-[10px] text-[var(--text-muted)]">
            Shared sample account with partial progress. Data resets when the server restarts.
          </p>
        </div>
      </div>
    </div>
  );
}
