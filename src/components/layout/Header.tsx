import { Compass, User, LogOut, Target, Menu, X } from "lucide-react";
import { useLearner } from "../../app/LearnerContext";
import { ThemeToggle } from "../common/ThemeToggle";
import { Link, useNavigate } from "react-router-dom";

export function Header({ onMenuToggle }: { onMenuToggle: () => void }) {
  const { learner, logout } = useLearner();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const formattedCareer = (learner?.target_career || "genai_engineer")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return (
    <header className="h-16 border-b border-[var(--border-color)] bg-[var(--bg-primary)] sticky top-0 z-40 px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single text element wordmark */}
      <Link to="/dashboard" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[var(--text-main)] shrink-0">
        <span className="w-8 h-8 rounded-md bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 flex items-center justify-center text-[var(--accent-gold)]">
          <Compass className="w-5 h-5" aria-hidden="true" />
        </span>
        <span>PathFinder</span>
      </Link>

      {/* Zone 2: Target Career Context Kicker */}
      <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-md border border-[var(--border-color)] text-[10px] text-[var(--text-muted)]">
        <Target className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
        <span>Target track: <strong className="text-[var(--text-main)] font-medium">{formattedCareer}</strong></span>
        <span className="w-px h-3 bg-[var(--text-muted)] mx-1" aria-hidden="true" />
        <span className="text-[10px] font-mono text-[var(--text-muted)]">{learner?.hours_per_week || 10}h/week</span>
        <Link to="/set-goal" className="text-[var(--accent-gold)] hover:text-[var(--accent-gold)] font-medium ml-1">
          Change
        </Link>
      </div>

      {/* Zone 3: Account Actions */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          onClick={onMenuToggle}
          className="md:hidden p-3 rounded-md bg-[var(--bg-card)]/60 hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] hover:text-white transition-colors border border-[var(--border-color)]/50"
          title="Open navigation"
          aria-label="Open navigation"
          aria-expanded="false"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>
        <ThemeToggle />

        {learner ? (
          <div className="flex items-center gap-3 pl-3 border-l border-[var(--border-color)]">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-[var(--text-main)] truncate max-w-[120px]">
                {learner.name}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] truncate max-w-[120px]">
                {learner.experience_level || "Learner"}
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="p-3 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card-hover)] rounded-lg transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="px-3.5 py-1.5 text-xs font-medium text-[var(--text-main)] bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] rounded-lg transition-colors"
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
}
