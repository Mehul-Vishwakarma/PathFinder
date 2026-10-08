import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Route,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { useLearner } from "../app/LearnerContext";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { ApiError, api } from "../services/api";

/**
 * Auth surface at /login — sign in or create an account.
 *
 * On success the bearer token is stored and the server-resolved learner id
 * becomes the active identity — the app never hand-picks learner ids. The API
 * contract is unchanged (POST /api/auth/{login,register} → TokenResponse).
 *
 * Design: two-column console — a brand/value rail that states what an account
 * unlocks, and a focused form card. The rail collapses under the form on
 * narrow viewports so the form is always the first thing read.
 */

type Mode = "login" | "register";

const MODES: { value: Mode; label: string }[] = [
  { value: "login", label: "Sign in" },
  { value: "register", label: "Create account" },
];

const VALUE_PROPS = [
  { icon: Target, text: "Set a career goal and let PathFinder measure where you actually stand." },
  { icon: Route, text: "Get a prerequisite-aware path — blocked steps unlock as mastery grows." },
  { icon: Sparkles, text: "Assess progress so the plan recalculates instead of going stale." },
] as const;

/** Minimum length enforced by the backend schema (RegisterRequest.password). */
const MIN_PASSWORD = 8;

interface Strength {
  /** 1–4, drives the meter's filled segments. */
  score: number;
  label: string;
  tone: "weak" | "fair" | "strong" | "none";
}

/**
 * Client-side password strength signal for the registration form.
 * Advisory only — the server remains the sole validator of record.
 */
function scorePassword(value: string): Strength {
  if (value.length === 0) return { score: 0, label: "", tone: "none" };
  let points = 0;
  if (value.length >= MIN_PASSWORD) points += 1;
  if (value.length >= 12) points += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points += 1;
  if (/\d/.test(value) && /[^\w\s]/.test(value)) points += 1;

  if (value.length < MIN_PASSWORD) {
    return { score: 1, label: `Too short — ${MIN_PASSWORD}+ characters`, tone: "weak" };
  }
  if (points <= 2) return { score: 2, label: "Weak — add length or a mix of characters", tone: "weak" };
  if (points === 3) return { score: 3, label: "Fair — a number or symbol makes it stronger", tone: "fair" };
  return { score: 4, label: "Strong password", tone: "strong" };
}

export default function Login() {
  const { authenticate, isAuthenticated } = useLearner();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Landing CTAs deep-link intent (?mode=register) instead of guessing.
  const initialMode: Mode = searchParams.get("mode") === "login" ? "login" : "register";
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only animate on an actual mode switch — the card already has a mount reveal,
  // so animating the children on first paint would double up.
  const [hasSwitched, setHasSwitched] = useState(false);

  const isRegister = mode === "register";
  const strength = useMemo(() => scorePassword(password), [password]);

  // Someone who is already signed in has no business on the auth screen.
  useEffect(() => {
    if (isAuthenticated) navigate("/dashboard", { replace: true });
  }, [isAuthenticated, navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setHasSwitched(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = isRegister
        ? await api.register({
            email: email.trim(),
            password,
            name: name.trim() || undefined,
          })
        : await api.login({ email: email.trim(), password });
      authenticate(result.learner_id, result.access_token);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(describeAuthError(err, isRegister));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {/* Value rail — the "why" behind creating an account. */}
      <aside className="auth__rail" aria-hidden={false}>
        <Link to="/" className="auth__brand">
          PathFinder
        </Link>
        <div className="auth__rail-body">
          <p className="auth__eyebrow">
            <Sparkles size={13} /> Personalized learning intelligence
          </p>
          <h1 className="auth__headline">
            Your learning path,
            <br />
            built around you.
          </h1>
          <ul className="auth__props">
            {VALUE_PROPS.map(({ icon: Icon, text }) => (
              <li key={text} className="auth__prop">
                <span className="auth__prop-icon">
                  <Icon size={15} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="auth__rail-foot">
          <ShieldCheck size={13} /> Your assessments and progress stay tied to your account.
        </p>
      </aside>

      {/* Form column */}
      <main className="auth__panel" id="main-content">
        <div className="auth__panel-top">
          <Link to="/" className="auth__back">
            <ArrowLeft size={13} /> Home
          </Link>
          <div className="auth__panel-actions">
            <ThemeToggle />
            <span className="auth__mark" aria-hidden>◈</span>
          </div>
        </div>

        <div className="auth__card">
          <div className="auth__tabs" role="tablist" aria-label="Authentication mode">
            {MODES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`auth-tab-${value}`}
                aria-selected={mode === value}
                aria-controls="auth-form"
                className={`auth__tab${mode === value ? " auth__tab--active" : ""}`}
                onClick={() => switchMode(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <header
            key={`head-${mode}`}
            className={`auth__head${hasSwitched ? " pf-fade-up" : ""}`}
          >
            <h2 className="auth__title">
              {isRegister ? "Create your account" : "Welcome back"}
            </h2>
            <p className="auth__sub">
              {isRegister
                ? "One account, one continuous record of what you know."
                : "Sign in to pick up your path where you left it."}
            </p>
          </header>

          {error != null && (
            <p role="alert" className="auth__error">
              {error}
            </p>
          )}

          <form
            id="auth-form"
            key={`form-${mode}`}
            onSubmit={handleSubmit}
            className={`auth__form${hasSwitched ? " pf-fade-up" : ""}`}
            noValidate={false}
          >
            {isRegister && (
              <div className="auth__field">
                <label htmlFor="auth-name">Name <span className="auth__optional">(optional)</span></label>
                <input
                  id="auth-name"
                  name="name"
                  className="input auth__input"
                  type="text"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="auth__field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                name="email"
                className="input auth__input"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="auth__field">
              <div className="auth__label-row">
                <label htmlFor="auth-password">Password</label>
                {!isRegister && (
                  <Link to="/forgot-password" className="auth__forgot">
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="auth__input-wrap">
                <input
                  id="auth-password"
                  name="password"
                  className="input auth__input"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={isRegister ? MIN_PASSWORD : undefined}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  placeholder={isRegister ? `At least ${MIN_PASSWORD} characters` : "Your password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="auth__reveal"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {isRegister && password.length > 0 && (
                <div className={`auth__meter auth__meter--${strength.tone}`}>
                  <div className="auth__meter-track" aria-hidden>
                    {[1, 2, 3, 4].map((seg) => (
                      <span key={seg} className={seg <= strength.score ? "is-on" : undefined} />
                    ))}
                  </div>
                  <span className="auth__meter-label">{strength.label}</span>
                </div>
              )}
            </div>

            <button type="submit" className="button auth__submit" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 size={15} className="auth__spinner" aria-hidden /> Working…
                </>
              ) : (
                <>
                  {isRegister ? "Create account" : "Sign in"}
                  {!busy && <ArrowRight size={15} aria-hidden />}
                </>
              )}
            </button>
          </form>

          <p className="auth__switch">
            {isRegister ? "Already have an account?" : "New to PathFinder?"}{" "}
            <button
              type="button"
              className="auth__switch-btn"
              onClick={() => switchMode(isRegister ? "login" : "register")}
            >
              {isRegister ? "Sign in instead" : "Create an account"}
            </button>
          </p>

          <div className="auth__alt">
            <span className="auth__alt-rule" aria-hidden />
            <span className="auth__alt-text">or</span>
            <span className="auth__alt-rule" aria-hidden />
          </div>

          <Link to="/demo" className="button button--secondary auth__demo">
            Explore the demo instead
          </Link>
          <p className="auth__alt-note">
            <Check size={12} aria-hidden /> Pre-configured learner — no sign-up required.
          </p>
        </div>
      </main>
    </div>
  );
}

/**
 * Turns an ApiError into something a person can act on. The backend already
 * returns human-readable details (400 invalid email, 409 already registered,
 * 401 bad credentials); only transport failures get rewritten.
 */
function describeAuthError(err: unknown, isRegister: boolean): string {
  if (!(err instanceof ApiError)) {
    return "Something went wrong on our side. Please try again.";
  }
  if (err.kind === "network") {
    return "We couldn't reach PathFinder. Check your connection and try again.";
  }
  if (err.kind === "timeout") {
    return "The server took too long to respond. Please try again.";
  }
  if (err.status === 409) {
    return "That email is already registered. Try signing in instead.";
  }
  if (err.status === 401) {
    return "We couldn't sign you in with that email and password.";
  }
  return err.message || (isRegister ? "We couldn't create your account." : "We couldn't sign you in.");
}