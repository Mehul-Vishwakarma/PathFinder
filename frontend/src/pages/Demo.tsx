import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { useLearner } from "../app/LearnerContext";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { ApiError, api } from "../services/api";

/**
 * Demo entry point (/demo).
 *
 * Starts an isolated demo session via POST /api/demo/session, stores the
 * returned bearer token like any normal login, then routes into the REAL
 * dashboard — no fake demo UI anywhere. Handles backend-unavailable and
 * already-authenticated cases gracefully.
 */
export default function Demo() {
  const { isAuthenticated, authenticate, setDemoMode } = useLearner();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    // Already signed in (or returning to an active demo)? Just go to the app.
    if (isAuthenticated) {
      navigate("/dashboard", { replace: true });
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;

    setStatus("working");
    setError(null);
    api
      .startDemoSession()
      .then((result) => {
        authenticate(result.learner_id, result.access_token);
        setDemoMode(true);
        navigate("/dashboard", { replace: true });
      })
      .catch((err) => {
        setStatus("error");
        setError(
          err instanceof ApiError
            ? err.kind === "timeout"
              ? "The server may be waking up (free hosting sleeps when idle). Please wait a moment and retry."
              : err.kind === "network"
                ? "We couldn't reach PathFinder right now. Please check your connection and try again."
                : "We couldn't start the demo right now. Please try again."
            : "We couldn't start the demo right now. Please try again.",
        );
      });
  }, [isAuthenticated, authenticate, setDemoMode, navigate]);

  return (
    <div className="demo-entry">
      <div className="demo-entry__theme">
        <ThemeToggle />
      </div>
      <div className="card demo-entry__card pf-fade-up">
        {status === "error" ? (
          <>
            <h1 className="card__title">Demo unavailable</h1>
            <p className="card__subtitle pf-fade-in" role="alert">
              {error}
            </p>
            <div className="row pf-fade-in" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="button"
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
              <Link to="/" className="button button--secondary">
                Back to home
              </Link>
            </div>
          </>
        ) : (
          <>
            <h1 className="card__title">Preparing your PathFinder demo…</h1>
            <p className="card__subtitle">
              Loading the sample learner and learning path.
            </p>
            <p className="demo-entry__working" aria-live="polite">
              <Loader2 className="demo-entry__spinner" size={18} aria-hidden /> Setting
              things up — this only takes a moment.
            </p>
          </>
        )}
      </div>
      <p className="demo-entry__hint">
        Prefer your own account?{" "}
        <Link to="/login?mode=login" className="demo-entry__link">
          Sign in or create one <ArrowRight size={12} aria-hidden />
        </Link>
      </p>
    </div>
  );
}
