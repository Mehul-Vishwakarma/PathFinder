import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  getAuthSecret,
  getCorsOrigins,
  getFrontendBaseUrl,
  getPasswordResetTokenMinutes,
  getTokenExpiryMinutes,
  isProduction,
  isSmtpConfigured,
} from "../server/config";

const ORIGINAL_ENV = { ...process.env };

function resetEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value !== undefined) process.env[key] = value;
  }
}

describe("config", () => {
  beforeEach(resetEnv);
  afterEach(resetEnv);

  it("falls back to a dev secret outside production", () => {
    delete process.env.AUTH_SECRET_KEY;
    process.env.NODE_ENV = "development";
    expect(getAuthSecret()).toContain("dev");
  });

  it("refuses to run in production without AUTH_SECRET_KEY", () => {
    delete process.env.AUTH_SECRET_KEY;
    process.env.NODE_ENV = "production";
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET_KEY/);
  });

  it("uses AUTH_SECRET_KEY when provided", () => {
    process.env.AUTH_SECRET_KEY = "a-real-secret";
    expect(getAuthSecret()).toBe("a-real-secret");
  });

  it("defaults token expiry to 7 days and honours the override", () => {
    delete process.env.AUTH_TOKEN_EXPIRY_MINUTES;
    expect(getTokenExpiryMinutes()).toBe(10080);

    process.env.AUTH_TOKEN_EXPIRY_MINUTES = "60";
    expect(getTokenExpiryMinutes()).toBe(60);
  });

  it("defaults reset token expiry to 60 minutes", () => {
    delete process.env.PASSWORD_RESET_TOKEN_MINUTES;
    expect(getPasswordResetTokenMinutes()).toBe(60);
  });

  it("rejects a non-numeric expiry", () => {
    process.env.AUTH_TOKEN_EXPIRY_MINUTES = "not-a-number";
    expect(() => getTokenExpiryMinutes()).toThrow(/positive number/);
  });

  it("parses a comma-separated CORS allowlist", () => {
    process.env.CORS_ORIGINS = "https://a.example.com, https://b.example.com/";
    expect(getCorsOrigins()).toEqual(["https://a.example.com", "https://b.example.com"]);
  });

  it("returns an empty allowlist when CORS_ORIGINS is unset", () => {
    delete process.env.CORS_ORIGINS;
    expect(getCorsOrigins()).toEqual([]);
  });

  it("strips trailing slashes from FRONTEND_BASE_URL", () => {
    process.env.FRONTEND_BASE_URL = "https://app.example.com/";
    expect(getFrontendBaseUrl()).toBe("https://app.example.com");
  });

  it("reports SMTP as unconfigured without a host", () => {
    delete process.env.PASSWORD_RESET_SMTP_HOST;
    expect(isSmtpConfigured()).toBe(false);

    process.env.PASSWORD_RESET_SMTP_HOST = "smtp.example.com";
    expect(isSmtpConfigured()).toBe(true);
  });

  it("detects production mode", () => {
    process.env.NODE_ENV = "production";
    expect(isProduction()).toBe(true);
    process.env.NODE_ENV = "development";
    expect(isProduction()).toBe(false);
  });
});
