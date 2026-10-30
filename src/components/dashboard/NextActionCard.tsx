import { ArrowRight, Zap } from "lucide-react";
import { Link } from "react-router-dom";

interface NextActionCardProps {
  nextAction: string;
}

export function NextActionCard({ nextAction }: NextActionCardProps) {
  return (
    <div className="p-6 rounded-2xl bg-gradient-to-r from-[var(--accent-gold)]/10 via-[var(--bg-card)] to-[var(--bg-card)] border border-[var(--accent-gold)]/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-[10px] font-semibold text-[var(--accent-gold)] uppercase tracking-wider">
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span>Recommended Next Step</span>
        </div>
        <p className="text-base font-semibold text-[var(--text-main)]">{nextAction}</p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/assessment"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] text-[var(--text-main)] font-semibold text-sm rounded-xl transition-colors shadow-lg shadow-[var(--accent-gold)]/10"
        >
          <span>Take Skill Assessment</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
