import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Loader2, MailCheck } from "lucide-react";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { ApiError, api } from "../services/api";

/**
 * Password reset request (/forgot-password).
 *
 * The backend answers identically for a registered and an unregistered
 * address (that uniformity is its anti-enumeration contract), so this screen
 * shows the SAME confirmation either way and never branches on the address.
 * The link itself is delivered by email.
 */
export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.forgotPassword({ email: email.trim() });
      setSent(result.message);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.kind === "network"
            ? "We couldn't reach PathFinder. Check your connection and try again."
            : err.status === 429
              ? "Too many reset requests. Please wait a while and try again."
              : "We couldn't process that request. Please try again."
          : "We couldn't process that request. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (sent != null) {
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
          <p className="auth__eyebrow">
            <MailCheck size={13} /> Check your inbox
            </p>
            <h1 className="auth__headline">
              The link is
              <br />
              on its way.
            </h1>
            <ul className="auth__props">
              <li className="auth__prop">
                <span className="auth__prop-icon"><MailCheck size={15} /></span>
                Open the email and follow the reset link. It works once and expires shortly.
              </li>
              <li className="auth__prop">
                <span className="auth__prop-icon"><ArrowRight size={15} /></span>
                After resetting you can sign in with your new password.
              </li>
              <li className="auth__prop">
                <span className="auth__prop-icon"><ArrowLeft size={15} /></span>
                Didn't request this? No action needed — your password still works.
              </li>
            </ul>
          </div>
          <p className="auth__rail-foot">Check the spam folder if it hasn't arrived in a few minutes.</p>
        </aside>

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
            <header className="auth__head">
              <h2 className="auth__title">Reset link sent</h2>
              <p className="auth__sub">{sent}</p>
            </header>
            <p className="auth__alt-note auth__alt-note--block">
              Sent to <strong>{email.trim()}</strong>
            </p>
            <button
              type="button"
              className="button auth__submit"
              onClick={() => navigate("/login?mode=login")}
            >
              Back to sign in <ArrowRight size={15} aria-hidden />
            </button>
          </div>
        </main>
      </div>
    );
  }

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
          <p className="auth__eyebrow">
            <ArrowRight size={13} /> Account recovery
          </p>
          <h1 className="auth__headline">
            Locked out?
            <br />
            It happens.
          </h1>
          <ul className="auth__props">
            <li className="auth__prop">
              <span className="auth__prop-icon"><MailCheck size={15} /></span>
              Enter your email and we'll send a single-use reset link.
            </li>
            <li className="auth__prop">
              <span className="auth__prop-icon"><ArrowRight size={15} /></span>
              Your learning path and progress stay exactly where you left them.
            </li>
          </ul>
        </div>
        <p className="auth__rail-foot">Your password is never stored or emailed — only a link.</p>
      </aside>

      <main className="auth__panel" id="main-content">
        <div className="auth__panel-top">
          <Link to="/login?mode=login" className="auth__back">
            <ArrowLeft size={13} /> Back to sign in
          </Link>
          <div className="auth__panel-actions">
            <ThemeToggle />
            <span className="auth__mark" aria-hidden>◈</span>
          </div>
        </div>

        <div className="auth__card">
          <header className="auth__head">
            <h2 className="auth__title">Reset your password</h2>
            <p className="auth__sub">
              We'll email you a link to choose a new one.
            </p>
          </header>

          {error != null && (
            <p role="alert" className="auth__error">{error}</p>
          )}

          <form onSubmit={handleSubmit} className="auth__form">
            <div className="auth__field">
              <label htmlFor="reset-email">Email</label>
              <input
                id="reset-email"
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
            <button type="submit" className="button auth__submit" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 size={15} className="auth__spinner" aria-hidden /> Sending…
                </>
              ) : (
                <>
                  Send reset link <ArrowRight size={15} aria-hidden />
                </>
              )}
            </button>
          </form>

          <p className="auth__alt-note auth__alt-note--block">
            For privacy we confirm this whether or not the address is registered.
          </p>
        </div>
      </main>
    </div>
  );
}