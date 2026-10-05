import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLearner } from "../app/LearnerContext";
import { ApiError, api } from "../services/api";

/**
 * Phase 10R.4 minimal auth UI: login or register with email + password.
 * On success the bearer token is stored and the server-resolved learner id
 * becomes the active identity — the app never hand-picks learner ids.
 */
export default function Login() {
  const { authenticate } = useLearner();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result =
        mode === "login"
          ? await api.login({ email: email.trim(), password })
          : await api.register({
              email: email.trim(),
              password,
              name: name.trim() || undefined,
            });
      authenticate(result.learner_id, result.access_token);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Authentication failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="content" style={{ maxWidth: 440, margin: "48px auto" }}>
      <div className="card">
        <h1 className="card__title">Welcome to PathFinder</h1>
        <p className="card__subtitle">
          {mode === "login"
            ? "Log in to continue your learning journey."
            : "Create your account to start your learning journey."}
        </p>
        <form onSubmit={handleSubmit} className="form-grid">
          {mode === "register" && (
            <label className="form-field">
              Name
              <input
                className="input"
                type="text"
                value={name}
                autoComplete="name"
                placeholder="Ada Lovelace"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label className="form-field">
            Email
            <input
              className="input"
              type="email"
              required
              value={email}
              autoComplete="email"
              placeholder="you@example.com"
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="form-field">
            Password
            <input
              className="input"
              type="password"
              required
              minLength={8}
              value={password}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder={mode === "login" ? "Your password" : "At least 8 characters"}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error != null && (
            <p role="alert" className="login-error" style={{ margin: 0 }}>
              {error}
            </p>
          )}
          <button type="submit" className="button" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
        <p className="card__subtitle" style={{ marginTop: 12 }}>
          {mode === "login" ? (
            <>
              New here?{" "}
              <button type="button" className="button button--secondary button--small" onClick={() => setMode("register")}>
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button type="button" className="button button--secondary button--small" onClick={() => setMode("login")}>
                Log in
              </button>
            </>
          )}
        </p>
        <p className="card__subtitle" style={{ marginTop: 8, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link to="/" className="muted">← Back to home</Link>
          <Link to="/demo">Just exploring? Try the demo</Link>
        </p>
      </div>
    </div>
  );
}
