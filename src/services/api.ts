/**
 * Centralized PathFinder API client.
 *
 * - All backend access goes through this module (no URLs hardcoded elsewhere).
 * - Base URL comes from VITE_API_BASE_URL (see .env.example).
 * - Failures are normalized into ApiError so the UI can render clear states
 *   without crashing the React tree.
 */
import type {
  AIExplainRequest,
  AIResponse,
  AITutorRequest,
  ActivityRequest,
  ActivityResponse,
  AdaptationResult,
  AssessmentDetail,
  AssessmentResult,
  AssessmentStartRequest,
  AssessmentStartResponse,
  AssessmentSubmitRequest,
  AuthResponse,
  Certificate,
  CompleteRequest,
  CompleteResponse,
  ContactRequest,
  ContactResponse,
  Dashboard,
  DemoStateResponse,
  ForgotPasswordRequest,
  GenericMessageResponse,
  GoalUpdateRequest,
  GoalUpdateResponse,
  HealthResponse,
  LearnerProgress,
  LearnerProfile,
  LoginRequest,
  MeResponse,
  Notification,
  PathGenerateRequest,
  PathGenerateResponse,
  ProfileResponse,
  RecalculateRequest,
  RegisterRequest,
  ResetPasswordRequest,
  SkillMastery,
} from "../types/api";

/** Base API URL, resolved once at module load. */
export const API_BASE_URL: string = (() => {
  const envUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "");
  if (!envUrl || envUrl.includes(":8000") || envUrl.includes("127.0.0.1") || envUrl.includes("localhost")) {
    return "";
  }
  return envUrl;
})();

/** Default request timeout in milliseconds. */
const DEFAULT_TIMEOUT_MS = 20_000;

/**
 * Auth calls get 90s instead of the 20s default. Login/register are a real
 * user's first touch, and free-tier hosting cold-starts after idle (30-60s on
 * the first request) exactly like the demo session - the 20s default would
 * show a spurious "unreachable" error on a healthy backend. Override with
 * VITE_AUTH_TIMEOUT_MS.
 */
const AUTH_TIMEOUT_MS = Number(import.meta.env.VITE_AUTH_TIMEOUT_MS) || 90_000;

/* ------------------------------------------------------------------ */
/* Auth token storage (Phase 10R.4)                                      */
/* ------------------------------------------------------------------ */

/** localStorage key for the bearer token. */
const TOKEN_KEY = "pathfinder.authToken";

/** Current bearer token, or null when logged out. */
export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

/** Normalized error thrown by every API call. */
export class ApiError extends Error {
  readonly status?: number;
  readonly kind: "network" | "http" | "timeout" | "parse" | "unknown";

  constructor(
    message: string,
    kind: ApiError["kind"],
    status?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

function extractDetail(body: unknown): string | null {
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (detail != null) return JSON.stringify(detail);
  }
  return null;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Low-level request helper. Throws ApiError on any failure.
 */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  // Allow an external signal (e.g. component unmount) to abort too.
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onExternalAbort);
  }

  let response: Response;
  try {
    const token = getToken();
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        // Phase 10R.4: server derives learner identity from this token.
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) {
      // Distinguish our timeout from a caller-initiated abort.
      if (signal?.aborted) throw err;
      throw new ApiError(
        `Request to ${path} timed out after ${timeoutMs}ms`,
        "timeout",
      );
    }
    throw new ApiError(
      `Could not reach the PathFinder backend at ${API_BASE_URL || window.location.origin}. Is it running?`,
      "network",
    );
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }

  if (!response.ok) {
    let detail: string | null = null;
    try {
      detail = extractDetail(await response.json());
    } catch {
      // Response body was empty or not JSON - fall through to status text.
    }
    throw new ApiError(
      detail ?? `Request failed with status ${response.status} ${response.statusText}`,
      "http",
      response.status,
    );
  }

  // 204 No Content or truly empty bodies.
  if (response.status === 204) {
    return undefined as T;
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(
      `Received a malformed (non-JSON) response from ${path}`,
      "parse",
    );
  }
}

/* ------------------------------------------------------------------ */
/* Health                                                              */
/* ------------------------------------------------------------------ */

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>("/health", { signal });
}

/* ------------------------------------------------------------------ */
/* Auth (Phase 10R.4)                                                    */
/* ------------------------------------------------------------------ */

export function register(
  payload: RegisterRequest,
  signal?: AbortSignal,
): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: payload,
    signal,
    timeoutMs: AUTH_TIMEOUT_MS,
  });
}

export function login(
  payload: LoginRequest,
  signal?: AbortSignal,
): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: payload,
    signal,
    timeoutMs: AUTH_TIMEOUT_MS,
  });
}

export function getMe(signal?: AbortSignal): Promise<MeResponse> {
  return request<MeResponse>("/api/auth/me", { signal });
}

/**
 * Persist goal edits to the authenticated account. The account is the source
 * of truth, so a career/hours change survives logout and other browsers.
 */
export function updateGoal(
  payload: GoalUpdateRequest,
  signal?: AbortSignal,
): Promise<GoalUpdateResponse> {
  return request<GoalUpdateResponse>("/api/profile/me", {
    method: "PATCH",
    body: payload,
    signal,
    timeoutMs: AUTH_TIMEOUT_MS,
  });
}

/**
 * Request a password reset link. Always resolves with the same message
 * regardless of whether the address exists - that uniformity is the endpoint's
 * anti-enumeration contract, so the UI must never branch on it.
 */
export function forgotPassword(
  payload: ForgotPasswordRequest,
  signal?: AbortSignal,
): Promise<GenericMessageResponse> {
  return request<GenericMessageResponse>("/api/auth/forgot-password", {
    method: "POST",
    body: payload,
    signal,
    timeoutMs: AUTH_TIMEOUT_MS,
  });
}

/**
 * Read-only check that a reset link is still usable. Does NOT consume the
 * token - redemption does that once, on submit.
 */
export function verifyResetToken(
  token: string,
  signal?: AbortSignal,
): Promise<GenericMessageResponse> {
  return request<GenericMessageResponse>(
    `/api/auth/reset-password?token=${encodeURIComponent(token)}`,
    { signal, timeoutMs: AUTH_TIMEOUT_MS },
  );
}

/** Redeem a reset token and set a new password. */
export function resetPassword(
  payload: ResetPasswordRequest,
  signal?: AbortSignal,
): Promise<GenericMessageResponse> {
  return request<GenericMessageResponse>("/api/auth/reset-password", {
    method: "POST",
    body: payload,
    signal,
    timeoutMs: AUTH_TIMEOUT_MS,
  });
}

/* ------------------------------------------------------------------ */
/* Demo                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Start a one-click demo session. Creates an isolated, pre-seeded demo
 * learner on the server and returns the SAME TokenResponse contract as
 * login/register - the session then flows through all normal protected APIs.
 * No demo credentials exist anywhere in the frontend.
 *
 * Timeout is 90s (not the default 20s): free-tier hosting cold-starts after
 * idle and can take 30-60s - a normal timeout would wrongly show the demo
 * as unavailable on the first click.
 */
export function startDemoSession(signal?: AbortSignal): Promise<AuthResponse> {
  return request<AuthResponse>("/api/demo/session", {
    method: "POST",
    signal,
    timeoutMs: 90_000,
  });
}

export function getDemoState(signal?: AbortSignal): Promise<DemoStateResponse> {
  return request<DemoStateResponse>("/api/demo/state", { signal });
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export function createProfile(
  profile: LearnerProfile,
  signal?: AbortSignal,
): Promise<ProfileResponse> {
  return request<ProfileResponse>("/api/profile/create", {
    method: "POST",
    body: profile,
    signal,
  });
}

export function extractProfile(
  message: string,
  signal?: AbortSignal,
): Promise<ProfileResponse> {
  return request<ProfileResponse>("/api/profile/extract", {
    method: "POST",
    body: { message },
    signal,
  });
}

/* ------------------------------------------------------------------ */
/* Path                                                                */
/* ------------------------------------------------------------------ */

export function generatePath(
  payload: PathGenerateRequest,
  signal?: AbortSignal,
): Promise<PathGenerateResponse> {
  return request<PathGenerateResponse>("/api/path/generate", {
    method: "POST",
    body: payload,
    signal,
  });
}

/* ------------------------------------------------------------------ */
/* Progress                                                            */
/* ------------------------------------------------------------------ */

export function recordActivity(
  payload: ActivityRequest,
  signal?: AbortSignal,
): Promise<ActivityResponse> {
  return request<ActivityResponse>("/api/progress/activity", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function completeResource(
  payload: CompleteRequest,
  signal?: AbortSignal,
): Promise<CompleteResponse> {
  return request<CompleteResponse>("/api/progress/complete", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function getProgress(
  learnerId: number,
  signal?: AbortSignal,
): Promise<LearnerProgress> {
  return request<LearnerProgress>(`/api/progress/${learnerId}`, { signal });
}

export function getSkillMastery(
  learnerId: number,
  signal?: AbortSignal,
): Promise<SkillMastery[]> {
  return request<SkillMastery[]>(`/api/progress/${learnerId}/skills`, { signal });
}

export function getDashboard(
  learnerId: number,
  signal?: AbortSignal,
): Promise<Dashboard> {
  return request<Dashboard>(`/api/progress/dashboard/${learnerId}`, { signal });
}

export function getNotifications(
  learnerId: number,
  signal?: AbortSignal,
): Promise<Notification[]> {
  return request<Notification[]>(`/api/progress/notifications/${learnerId}`, {
    signal,
  });
}

export function getCertificate(
  learnerId: number,
  signal?: AbortSignal,
): Promise<Certificate> {
  return request<Certificate>(`/api/progress/certificate/${learnerId}`, { signal });
}

/* ------------------------------------------------------------------ */
/* Assessment                                                          */
/* ------------------------------------------------------------------ */

export function startAssessment(
  payload: AssessmentStartRequest,
  signal?: AbortSignal,
): Promise<AssessmentStartResponse> {
  return request<AssessmentStartResponse>("/api/assessment/start", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function submitAssessment(
  payload: AssessmentSubmitRequest,
  signal?: AbortSignal,
): Promise<AssessmentResult> {
  return request<AssessmentResult>("/api/assessment/submit", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function getAssessment(
  assessmentId: number,
  signal?: AbortSignal,
): Promise<AssessmentDetail> {
  return request<AssessmentDetail>(`/api/assessment/${assessmentId}`, { signal });
}

export function getAssessmentResult(
  assessmentId: number,
  signal?: AbortSignal,
): Promise<AssessmentResult> {
  return request<AssessmentResult>(`/api/assessment/${assessmentId}/result`, { signal });
}

/* ------------------------------------------------------------------ */
/* Adaptation                                                          */
/* ------------------------------------------------------------------ */

export function recalculate(
  payload: RecalculateRequest,
  signal?: AbortSignal,
): Promise<AdaptationResult> {
  return request<AdaptationResult>("/api/adaptation/recalculate", {
    method: "POST",
    body: payload,
    signal,
  });
}

/* ------------------------------------------------------------------ */
/* Contact / Hire                                                      */
/* ------------------------------------------------------------------ */

/**
 * Submit a Hire Me / contact enquiry. Delivered to the configured inbox via
 * SMTP; resolves with the same acknowledgement whether or not SMTP is wired
 * in development.
 */
export function sendContactMessage(
  payload: ContactRequest,
  signal?: AbortSignal,
): Promise<ContactResponse> {
  return request<ContactResponse>("/api/contact", {
    method: "POST",
    body: payload,
    signal,
    timeoutMs: 30_000,
  });
}

/* ------------------------------------------------------------------ */
/* AI Tutor                                                            */
/* ------------------------------------------------------------------ */

export function explain(
  payload: AIExplainRequest,
  signal?: AbortSignal,
): Promise<AIResponse> {
  return request<AIResponse>("/api/ai/explain", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function tutor(
  payload: AITutorRequest,
  signal?: AbortSignal,
): Promise<AIResponse> {
  return request<AIResponse>("/api/ai/tutor", {
    method: "POST",
    body: payload,
    signal,
  });
}

/** Convenience namespace so callers can `import { api } from ".../api"`. */
export const api = {
  API_BASE_URL,
  ApiError,
  getHealth,
  getToken,
  setToken,
  clearToken,
  register,
  login,
  getMe,
  updateGoal,
  forgotPassword,
  verifyResetToken,
  resetPassword,
  startDemoSession,
  getDemoState,
  createProfile,
  extractProfile,
  generatePath,
  recordActivity,
  completeResource,
  getProgress,
  getSkillMastery,
  getDashboard,
  getNotifications,
  getCertificate,
  startAssessment,
  submitAssessment,
  getAssessment,
  getAssessmentResult,
  recalculate,
  sendContactMessage,
  explain,
  tutor,
};

export default api;
