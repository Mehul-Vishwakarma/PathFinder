/**
 * Applies Google or Bing site verification meta tags if environment variables are set.
 */
export function applySiteVerification(): void {
  try {
    const googleVerification = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION;
    if (googleVerification && typeof document !== "undefined") {
      let meta = document.querySelector('meta[name="google-site-verification"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "google-site-verification");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", googleVerification);
    }

    const bingVerification = import.meta.env.VITE_BING_SITE_VERIFICATION;
    if (bingVerification && typeof document !== "undefined") {
      let meta = document.querySelector('meta[name="msvalidate.01"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "msvalidate.01");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", bingVerification);
    }
  } catch (e) {
    // Silent no-op if execution occurs outside DOM context
  }
}
