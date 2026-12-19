import React from "react";
import { ArrowRight, Zap } from "lucide-react";
import { Link } from "react-router-dom";

interface NextActionCardProps {
  nextAction: string;
}

export const NextActionCard = React.memo(function NextActionCard({ nextAction }: NextActionCardProps) {
  return (
    <div className="p-6 rounded-2xl bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-900 border border-amber-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider">
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span>Recommended Next Step</span>
        </div>
        <p className="text-base font-semibold text-slate-100">{nextAction}</p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/assessment"
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-xl transition-colors shadow-lg shadow-amber-500/10"
        >
          <span>Take Skill Assessment</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
});
