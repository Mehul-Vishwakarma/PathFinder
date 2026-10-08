import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  clearToken as clearStoredToken,
  getMe,
  getToken as getStoredToken,
  setToken as storeToken,
} from "../services/api";

const LEARNER_ID_KEY = "pathfinder.learnerId";
const CAREER_KEY = "pathfinder.targetCareer";
const HOURS_KEY = "pathfinder.hoursPerWeek";
const DEMO_KEY = "pathfinder.demoMode";

const DEFAULT_LEARNER_ID = 1;
const DEFAULT_CAREER = "genai_engineer";
const DEFAULT_HOURS = 10;

interface LearnerContextValue {
  learnerId: number;
  setLearnerId: (id: number) => void;
  targetCareer: string;
  setTargetCareer: (career: string) => void;
  hoursPerWeek: number;
  setHoursPerWeek: (hours: number) => void;
  /** Phase 10R.4: bearer token — the server derives learner identity from it. */
  token: string | null;
  isAuthenticated: boolean;
  /** Persist a login/register result (token + server-resolved learner id). */
  authenticate: (learnerId: number, token: string) => void;
  /** Demo Mode: true while the current session was started via /demo. */
  isDemoMode: boolean;
  setDemoMode: (isDemo: boolean) => void;
  logout: () => void;
}

const LearnerContext = createContext<LearnerContextValue | null>(null);

function readNumber(key: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(key);
  const parsed = raw == null ? NaN : Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readString(key: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return window.localStorage.getItem(key) ?? fallback;
}

/**
 * Holds the active learner session. Phase 10R.4: the bearer token is the
 * identity — learnerId is set from the authenticated server response
 * (login/register/me), never typed in by hand.
 */
export function LearnerProvider({ children }: { children: ReactNode }) {
  const [learnerId, setLearnerIdState] = useState<number>(() =>
    readNumber(LEARNER_ID_KEY, DEFAULT_LEARNER_ID),
  );
  const [targetCareer, setTargetCareerState] = useState<string>(() =>
    readString(CAREER_KEY, DEFAULT_CAREER),
  );
  const [hoursPerWeek, setHoursPerWeekState] = useState<number>(() =>
    readNumber(HOURS_KEY, DEFAULT_HOURS),
  );
  const [token, setTokenState] = useState<string | null>(() =>
    typeof window === "undefined" ? null : getStoredToken(),
  );
  const [isDemoMode, setDemoModeState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(DEMO_KEY) === "1";
    } catch {
      return false;
    }
  });

  const setDemoMode = useCallback((isDemo: boolean) => {
    setDemoModeState(isDemo);
    try {
      if (isDemo) window.localStorage.setItem(DEMO_KEY, "1");
      else window.localStorage.removeItem(DEMO_KEY);
    } catch {
      /* ignore storage failures */
    }
  }, []);

  const setLearnerId = useCallback((id: number) => {
    const safe = Number.isFinite(id) && id > 0 ? Math.floor(id) : DEFAULT_LEARNER_ID;
    setLearnerIdState(safe);
    window.localStorage.setItem(LEARNER_ID_KEY, String(safe));
  }, []);

  const setTargetCareer = useCallback((career: string) => {
    const safe = career.trim() || DEFAULT_CAREER;
    setTargetCareerState(safe);
    window.localStorage.setItem(CAREER_KEY, safe);
  }, []);

  const setHoursPerWeek = useCallback((hours: number) => {
    const safe = Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_HOURS;
    setHoursPerWeekState(safe);
    window.localStorage.setItem(HOURS_KEY, String(safe));
  }, []);

  const authenticate = useCallback(
    (id: number, nextToken: string) => {
      storeToken(nextToken);
      setTokenState(nextToken);
      setLearnerId(id);
    },
    [setLearnerId],
  );

  // Phase 10R.7 — the account is the source of truth for the goal. On load,
  // and again right after login, hydrate the career and hours from /me so a
  // change made on another browser (or via PATCH /api/profile/me) shows up.
  useEffect(() => {
    if (!token) return;
    let active = true;
    getMe()
      .then((me) => {
        if (!active) return;
        setLearnerId(me.learner_id);
        if (me.target_career) setTargetCareer(me.target_career);
        if (Number.isFinite(me.hours_per_week)) setHoursPerWeek(me.hours_per_week);
      })
      .catch(() => {
        // A transient failure keeps the locally stored values; a 401 is handled
        // by the API layer / route guards.
      });
    return () => {
      active = false;
    };
  }, [token, setLearnerId, setTargetCareer, setHoursPerWeek]);

  const logout = useCallback(() => {
    clearStoredToken();
    setTokenState(null);
    setDemoMode(false);
  }, [setDemoMode]);

  const value = useMemo<LearnerContextValue>(
    () => ({
      learnerId,
      setLearnerId,
      targetCareer,
      setTargetCareer,
      hoursPerWeek,
      setHoursPerWeek,
      token,
      isAuthenticated: token != null,
      authenticate,
      isDemoMode,
      setDemoMode,
      logout,
    }),
    [learnerId, setLearnerId, targetCareer, setTargetCareer, hoursPerWeek, setHoursPerWeek, token, authenticate, isDemoMode, setDemoMode, logout],
  );

  return <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>;
}

export function useLearner(): LearnerContextValue {
  const ctx = useContext(LearnerContext);
  if (!ctx) {
    throw new Error("useLearner must be used within a LearnerProvider");
  }
  return ctx;
}
