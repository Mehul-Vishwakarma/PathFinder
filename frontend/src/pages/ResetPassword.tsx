import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { ApiError, api } from "../services/api";

/**
 * Set a new password from an emailed link (/reset-password?token=…).
 *
 * The token is read from the query string and verified READ-ONLY on mount, so
 * an expired or already-used link is reported before the user types anything.
 * Verification never consumes the token — redemption does, once, on submit.
 */

const MIN_PASSWORD = 8;

type Phase = "checking" | "ready" | "invalid" | "done";

interface Strength {
  score: number;
  label: string;
  tone: "weak" | "fair" | "strong" | "none";
}

/** Advisory client-side signal; the server validates at 8 characters. */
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

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = useMemo(() => searchParams.get("token") ?? "", [searchParams]);
  const [phase, setPhase] = useState<Phase>(token ? "checking" : "invalid");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => scorePassword(password), [password]);
  const mismatch = confirm.length > 0 && confirm !== password;

  // Read-only validity check. Any failure resolves to "invalid" — the server
  // deliberately returns one generic 400 for every unusable token.
  useEffect(() => {
    if (!token) return;
    let active = true;
    api
      .verifyResetToken(token)
      .then(() => {
        if (active) setPhase("ready");
      })
      .catch(() => {
        if (active) setPhase("invalid");
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || phase !== "ready") return;
    if (mismatch) {
      setError("Those passwords don't match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword({ token, new_password: password });
      setPhase("done");
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        // Expired, already used, or consumed by someone else.
        setPhase("invalid");
      } else {
        setError(
          err instanceof ApiError && err.kind === "network"
            ? "We couldn't reach PathFinder. Check your connection and try again."
            : "We couldn't update your password. Please try again.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  if (phase === "checking") {
    return (
      <AuthFrame
        back="/forgot-password"
        eyebrow={<><KeyRound size={13} /> Checking your link</>}
        headline={<>One moment.</>}
        foot="Verifying that this reset link is still valid."
      >
        <div className="auth__card">
          <p className="auth__working" aria-live="polite">
            <Loader2 size={16} className="auth__spinner" aria-hidden /> Checking your reset link…
          </p>
        </div>
      </AuthFrame>
    );
  }

  if (phase === "invalid") {
    return (
      <AuthFrame
        back="/login?mode=login"
        eyebrow={<><KeyRound size={13} /> Link no longer valid</>}
        headline={<>This link has
          <br />
          expired.</>}
        foot="Reset links work once and expire after a short time."
      >
        <div className="auth__card">
          <header className="auth__head">
            <h2 className="auth__title">We can't use this link</h2>
            <p className="auth__sub">
              Reset links are single-use and expire quickly. Request a fresh one and
              it'll work from there.
            </p>
          </header>
          <Link to="/forgot-password" className="button auth__submit">
            Request a new link <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      </AuthFrame>
    );
  }

  if (phase === "done") {
    return (
      <AuthFrame
        back="/login?mode=login"
        eyebrow={<><ShieldCheck size={13} /> Password updated</>}
        headline={<>You're back
          <br />
          in control.</>}
        foot="Sign in with your new password to continue."
      >
        <div className="auth__card">
          <header className="auth__head">
            <h2 className="auth__title">Your password has been reset</h2>
            <p className="auth__sub">
              Your learning path, progress, and assessments are untouched.
            </p>
          </header>
          <button
            type="button"
            className="button auth__submit"
            onClick={() => navigate("/login?mode=login", { replace: true })}
          >
            Sign in <ArrowRight size={15} aria-hidden />
          </button>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      back="/login?mode=login"
      eyebrow={<><KeyRound size={13} /> Choose a new password</>}
      headline={<>Secure your
        <br />
        account.</>}
      foot="Pick something you don't reuse from another site."
    >
      <div className="auth__card">
        <header className="auth__head">
          <h2 className="auth__title">Set a new password</h2>
          <p className="auth__sub">Then sign in with it like nothing changed.</p>
        </header>

        {error != null && <p role="alert" className="auth__error">{error}</p>}

        <form onSubmit={handleSubmit} className="auth__form">
          <div className="auth__field">
            <label htmlFor="new-password">New password</label>
            <div className="auth__input-wrap">
              <input
                id="new-password"
                name="new-password"
                className="input auth__input"
                type={showPassword ? "text" : "password"}
                required
                minLength={MIN_PASSWORD}
                autoComplete="new-password"
                placeholder={`At least ${MIN_PASSWORD} characters`}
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
            {password.length > 0 && (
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

          <div className="auth__field">
            <label htmlFor="confirm-password">Confirm new password</label>
            <input
              id="confirm-password"
              name="confirm-password"
              className="input auth__input"
              type={showPassword ? "text" : "password"}
              required
              minLength={MIN_PASSWORD}
              autoComplete="new-password"
              placeholder="Type it once more"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={mismatch}
            />
            {mismatch && (
              <span className="auth__hint auth__hint--error">Those passwords don't match.</span>
            )}
          </div>

          <button type="submit" className="button auth__submit" disabled={busy || mismatch}>
            {busy ? (
              <>
                <Loader2 size={15} className="auth__spinner" aria-hidden /> Updating…
              </>
            ) : (
              <>
                Update password <ArrowRight size={15} aria-hidden />
              </>
            )}
          </button>
        </form>
      </div>
    </AuthFrame>
  );
}

/** Shared two-column shell for the three reset states. */
function AuthFrame({
  eyebrow,
  headline,
  foot,
  back,
  children,
}: {
  eyebrow: React.ReactNode;
  headline: React.ReactNode;
  foot: string;
  back: string;
  children: React.ReactNode;
}) {
  return (
    <div className="auth">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="auth__rail" aria-hidden={true}>
        <Link to="/" className="auth__brand">
          PathFinder
        </Link>
        <div className="auth__rail-body">
          <p className="auth__eyebrow">{eyebrow}</p>
          <h1 className="auth__headline">{headline}</h1>
        </div>
        <p className="auth__rail-foot">{foot}</p>
      </aside>
      <main className="auth__panel" id="main-content">
        <div className="auth__panel-top">
          <Link to={back} className="auth__back">
            <ArrowLeft size={13} /> Back
          </Link>
          <div className="auth__panel-actions">
            <ThemeToggle />
            <span className="auth__mark" aria-hidden>◈</span>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}