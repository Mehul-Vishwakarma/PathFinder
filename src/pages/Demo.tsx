import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Compass, Sparkles } from "lucide-react";
import { useLearner } from "../app/LearnerContext";

export default function Demo() {
  const { startDemo } = useLearner();
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    startDemo().then(() => {
      if (mounted) navigate("/dashboard", { replace: true });
    }).catch(() => {
      if (mounted) navigate("/login");
    });
    return () => {
      mounted = false;
    };
  }, [startDemo, navigate]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 animate-pulse">
          <Compass className="w-6 h-6" />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-amber-400">
          <Sparkles className="w-4 h-4" />
          <span>Provisioning Isolated Demo Sandbox...</span>
        </div>
        <p className="text-xs text-slate-500 max-w-sm">
          Loading pre-configured GenAI Engineer persona, skill gaps, and adaptive roadmap.
        </p>
      </div>
    </div>
  );
}
