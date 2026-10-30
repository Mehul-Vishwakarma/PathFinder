import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Compass, Mail, ArrowRight, CheckCircle } from "lucide-react";
import api from "../services/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.forgotPassword({ email });
    } catch {
      // Uniform anti-enumeration contract
    } finally {
      setLoading(false);
      setSubmitted(true);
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
        <h2 className="text-xl font-bold text-[var(--text-main)]">Reset Password</h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] py-8 px-6 shadow-2xl rounded-2xl sm:px-10 space-y-6">
          {submitted ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-xl flex items-center justify-center mx-auto border border-emerald-500/20">
                <CheckCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm text-[var(--text-main)]">
                If an account matching <strong className="text-[var(--text-main)]">{email}</strong> exists, a password reset link has been issued.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-[10px] font-semibold text-[var(--accent-gold)] hover:text-[var(--accent-gold)]"
              >
                Back to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">Email address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                    className="w-full pl-9 pr-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-main)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] text-[var(--text-main)] font-bold rounded-xl text-sm transition-colors shadow-lg shadow-[var(--accent-gold)]/10 flex items-center justify-center gap-2"
              >
                <span>{loading ? "Issuing Link..." : "Request Reset Link"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="text-center">
                <Link to="/login" className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)]">
                  Cancel and return to sign in
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
