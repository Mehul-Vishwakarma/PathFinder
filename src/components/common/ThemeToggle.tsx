import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../app/ThemeContext";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className="p-3 rounded-lg bg-[var(--bg-card)]/60 hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] hover:text-white transition-colors border border-[var(--border-color)]/50"
      title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      aria-label="Toggle theme"
    >
      {theme === "dark" ? (
        <Sun className="w-5 h-5 text-[var(--accent-gold)]" />
      ) : (
        <Moon className="w-5 h-5 text-[var(--text-muted)]" />
      )}
    </button>
  );
}
