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

applySiteVerification();

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>
);
