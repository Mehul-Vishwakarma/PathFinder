/**
 * Central runtime configuration.
 *
 * Every environment variable the server reads is declared here so the set of
 * supported variables is discoverable from one place. `.env.example` mirrors
 * this file.
 *
 * Values are read lazily (on each call) rather than captured at module load,
 * so that entry points can adjust the environment before the first read.
 */

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

const DEV_AUTH_SECRET = "pathfinder-dev-secret-change-me";

function readInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Environment variable ${name} must be a positive number, got "${raw}".`);
  }
  return Math.floor(parsed);
}

function readString(name: string): string | undefined {
  const raw = process.env[name];
  if (!raw || !raw.trim()) return undefined;
  return raw.trim();
}

/**
 * JWT signing secret. In production the variable is mandatory and the server
 * refuses to start without it; in development a stable fallback keeps local
 * work frictionless.
 */
export function getAuthSecret(): string {
  const secret = readString("AUTH_SECRET_KEY");
  if (secret) return secret;
  if (isProduction()) {
    throw new Error(
      "AUTH_SECRET_KEY is required when NODE_ENV=production. " +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }
  return DEV_AUTH_SECRET;
}

/** Access token lifetime in minutes. Defaults to 7 days. */
export function getTokenExpiryMinutes(): number {
  return readInt("AUTH_TOKEN_EXPIRY_MINUTES", 10080);
}

/** Password reset token lifetime in minutes. Defaults to 60. */
export function getPasswordResetTokenMinutes(): number {
  return readInt("PASSWORD_RESET_TOKEN_MINUTES", 60);
}

/**
 * Allowed browser origins for cross-origin requests.
 * Empty means "no explicit allowlist" - see `createApiApp`.
 */
export function getCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS;
  if (!raw || !raw.trim()) return [];
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

/** Public origin of the frontend, used to build password reset links. */
export function getFrontendBaseUrl(): string | undefined {
  return readString("FRONTEND_BASE_URL")?.replace(/\/+$/, "");
}

export function getSmtpConfig() {
  return {
    host: readString("PASSWORD_RESET_SMTP_HOST"),
    port: readInt("PASSWORD_RESET_SMTP_PORT", 587),
    user: readString("PASSWORD_RESET_SMTP_USER"),
    password: readString("PASSWORD_RESET_SMTP_PASSWORD"),
    from: readString("PASSWORD_RESET_SMTP_FROM"),
  };
}

/** True when password reset emails can actually be delivered. */
export function isSmtpConfigured(): boolean {
  return Boolean(getSmtpConfig().host);
}

/**
 * Inbox that receives Hire Me / contact form submissions.
 *
 * Falls back to the SMTP sender so a single configured mailbox works without
 * a second variable, but a dedicated address is recommended.
 */
export function getContactInbox(): string | undefined {
  const smtp = getSmtpConfig();
  return readString("CONTACT_TO_EMAIL") ?? smtp.from ?? smtp.user;
}

/** True when the contact form can actually deliver a message. */
export function isContactConfigured(): boolean {
  return isSmtpConfigured() && Boolean(getContactInbox());
}

/**
 * Validates configuration that has no safe default. Called once at server
 * startup so a misconfigured deployment fails immediately instead of at the
 * first login attempt.
 */
export function assertRuntimeConfig(): void {
  if (!isProduction()) return;
  getAuthSecret();
}
