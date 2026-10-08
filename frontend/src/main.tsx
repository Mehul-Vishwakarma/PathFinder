import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import { ThemeProvider } from "./app/ThemeContext";
import { applySiteVerification } from "./app/siteVerification";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import "./styles/global.css";
import "./styles/motion.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element #root not found in index.html");
}

// Runs before first paint so crawler/user-agent verification sees the tag as
// early as possible. No-ops unless the env vars are set (see the module docs).
applySiteVerification();

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);
