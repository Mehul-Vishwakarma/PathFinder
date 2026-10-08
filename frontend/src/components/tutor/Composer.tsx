interface ComposerProps {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
}

/**
 * Free-form question input. Empty questions never reach the API (the backend
 * would 422 them). Skill scoping lives in the tappable skill cards above —
 * this box only ever sends what the user typed.
 */
export function Composer({ value, busy, onChange, onSend }: ComposerProps) {
  const canSend = value.trim().length > 0 && !busy;

  return (
    <div className="composer">
      <label className="form-field">
        <span className="metric__label">Your question</span>
        <textarea
          className="input composer__input"
          rows={3}
          maxLength={2000}
          placeholder="Ask about your learning path…"
          value={value}
          disabled={busy}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              if (canSend) onSend();
            }
          }}
        />
      </label>

      <div className="row">
        <button
          type="button"
          className="button"
          disabled={!canSend}
          onClick={onSend}
        >
          {busy ? "Sending…" : "Send"}
        </button>
      </div>
    </div>
  );
}
