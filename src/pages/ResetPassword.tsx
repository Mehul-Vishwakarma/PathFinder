import React, { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { Compass, Lock, ArrowRight, CheckCircle, AlertCircle } from "lucide-react";
import api from "../services/api";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.resetPassword({ token, new_password: newPassword });
      setSuccess(true);
      setTimeout(() => navigate("/login"), 2500);
    } catch (err: any) {
      setError(err.message || "Invalid or expired reset token.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-[var(--text-main)] font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <Link to="/" className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight text-[var(--text-main)]">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 flex items-center justify-center text-[var(--accent-gold)]">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </div>
          <span className="bg-gradient-to-r from-[var(--text-main)] via-slate-100 to-[var(--accent-gold)] bg-clip-text text-transparent">
            PathFinder
          </span>
        </Link>
        <h2 className="text-xl font-bold text-[var(--text-main)]">Set New Password</h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] py-8 px-6 shadow-2xl rounded-2xl sm:px-10 space-y-6">
          {success ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-xl flex items-center justify-center mx-auto border border-emerald-500/20">
                <CheckCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm text-[var(--text-main)]">Password updated successfully! Redirecting to sign in...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/20 text-[var(--accent-gold)] text-[10px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">New Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" aria-hidden="true" />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-main)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !token}
                className="w-full py-2.5 px-4 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] text-[var(--text-main)] font-bold rounded-xl text-sm transition-colors shadow-lg shadow-[var(--accent-gold)]/10 flex items-center justify-center gap-2"
              >
                <span>{loading ? "Updating..." : "Update Password"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
