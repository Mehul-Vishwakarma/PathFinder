/**
 * Search-engine ownership verification.
 *
 * Both Google Search Console and Bing Webmaster Tools can verify a property
 * with an HTML meta tag carrying a token that THEY generate once you register
 * the site. We cannot invent those values, so they arrive through Vite env
 * vars at build time:
 *
 *   VITE_GOOGLE_SITE_VERIFICATION=abc123...
 *   VITE_BING_SITE_VERIFICATION=xyz789...
 *
 * When a variable is unset the tag is simply not emitted — no placeholder, no
 * empty content attribute, nothing for a crawler to trip over.
 *
 * Note these run in the browser (build-time inlined values). Verification by
 * meta tag therefore depends on the crawler executing JavaScript. If you would
 * rather verify without JS — which is strictly more robust — use the DNS TXT
 * record method in Search Console instead, or drop a `BingSiteAuth.xml` file
 * into `public/` (both engines support it).
 */

type VerificationMeta = { name: string; content: string };

function readMeta(
  selector: string,
  name: string,
  envValue: string | undefined,
): VerificationMeta | null {
  const content = envValue?.trim();
  if (!content) return null;
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", name);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
  return { name, content };
}

/** Emit whichever verification tags are configured. Safe to call repeatedly. */
export function applySiteVerification() {
  const env = import.meta.env as Record<string, string | undefined>;
  readMeta(
    'meta[name="google-site-verification"]',
    "google-site-verification",
    env.VITE_GOOGLE_SITE_VERIFICATION,
  );
  readMeta(
    'meta[name="msvalidate.01"]',
    "msvalidate.01",
    env.VITE_BING_SITE_VERIFICATION,
  );
}