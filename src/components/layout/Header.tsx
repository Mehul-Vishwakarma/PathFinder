import { Compass, User, LogOut, Target } from "lucide-react";
import { useLearner } from "../../app/LearnerContext";
import { ThemeToggle } from "../common/ThemeToggle";
import { Link, useNavigate } from "react-router-dom";

export function Header() {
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
    <header className="h-16 border-b border-slate-800 bg-slate-950 sticky top-0 z-40 px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single text element wordmark */}
      <Link to="/dashboard" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white shrink-0">
        <span className="w-8 h-8 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
          <Compass className="w-5 h-5" aria-hidden="true" />
        </span>
        <span>PathFinder</span>
      </Link>

      {/* Zone 2: Target Career Context Kicker */}
      <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-800 text-xs text-slate-300">
        <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
        <span>Target track: <strong className="text-white font-medium">{formattedCareer}</strong></span>
        <span className="w-px h-3 bg-slate-700 mx-1" aria-hidden="true" />
        <span className="text-slate-400 font-mono text-[11px]">{learner?.hours_per_week || 10}h/week</span>
        <Link to="/set-goal" className="text-amber-400 hover:text-amber-300 font-medium ml-1">
          Change
        </Link>
      </div>

      {/* Zone 3: Account Actions */}
      <div className="flex items-center gap-3 shrink-0">
        <ThemeToggle />

        {learner ? (
          <div className="flex items-center gap-3 pl-3 border-l border-slate-800">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-slate-100 truncate max-w-[120px]">
                {learner.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate max-w-[120px]">
                {learner.experience_level || "Learner"}
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="px-3.5 py-1.5 text-xs font-medium text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors"
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
}
