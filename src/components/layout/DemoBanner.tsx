import { Sparkles, LogOut, RotateCcw } from "lucide-react";
import { useLearner } from "../../app/LearnerContext";
import { useNavigate } from "react-router-dom";

export function DemoBanner() {
  const { isDemo, logout, startDemo } = useLearner();
  const navigate = useNavigate();

  if (!isDemo) return null;

  return (
    <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          <strong className="text-amber-400 font-semibold">Demo Sandbox Session:</strong> You are exploring SkillForge AI in an isolated demo environment with pre-seeded progress.
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => startDemo()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-medium rounded transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Demo
        </button>
        <button
          onClick={() => {
            logout();
            navigate("/login");
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium rounded transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign In / Register
        </button>
      </div>
    </div>
  );
}
