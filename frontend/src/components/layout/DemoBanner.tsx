import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { useState } from "react";

/**
 * Demo Mode indicator. Subtle but obvious: a slim banner above the app content
 * explaining that the visitor is exploring a sample learner, with a natural
 * exit path to real registration. Dismissible for the current session.
 */
export function DemoBanner() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <div className="demo-banner" role="status">
      <span className="demo-banner__badge">Demo Mode</span>
      <span className="demo-banner__text">
        You're exploring PathFinder with a sample learner.
      </span>
      <Link to="/login" className="demo-banner__cta">
        Create Your Own Account
      </Link>
      <button
        type="button"
        className="demo-banner__close"
        aria-label="Dismiss demo banner"
        onClick={() => setDismissed(true)}
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
