import { useLearner } from "../../app/LearnerContext";
import { useNavigate } from "react-router-dom";
import { ConnectionStatus } from "../common/ConnectionStatus";
import { ThemeToggle } from "../common/ThemeToggle";
import type { AsyncState } from "../../hooks/useAsync";
import type { HealthResponse } from "../../types/api";

interface HeaderProps {
  title: string;
  health: AsyncState<HealthResponse>;
}

/**
 * Top bar. The learner identity comes from the auth session (never typed in);
 * career/hours here select which backend data to load, they do not perform
 * any calculation in the frontend.
 */
export function Header({ title, health }: HeaderProps) {
  const {
    learnerId,
    isAuthenticated,
    logout,
  } = useLearner();
  const navigate = useNavigate();

  return (
    <header className="header">
      <div className="header__title">{title}</div>

      <div className="header__controls">
        <ConnectionStatus health={health} />

        {/* Phase 10R.4: identity is server-resolved from the bearer token —
            no manual learner-id switcher (that was the IDOR vector). */}
        {isAuthenticated && (
          <span className="badge badge--neutral" title="Authenticated learner">
            Learner #{learnerId}
          </span>
        )}

        <ThemeToggle />

        {isAuthenticated && (
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
          >
            Log out
          </button>
        )}
      </div>
    </header>
  );
}
