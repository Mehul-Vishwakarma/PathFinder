import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "../services/api";
import type { Dashboard, MeResponse, AdaptationResult } from "../types/api";

interface LearnerContextType {
  learner: MeResponse | null;
  dashboard: Dashboard | null;
  isAuthenticated: boolean;
  isDemo: boolean;
  isLoading: boolean;
  error: string | null;
  login: (token: string, learnerId: number) => Promise<void>;
  logout: () => void;
  startDemo: () => Promise<void>;
  refreshLearnerData: () => Promise<void>;
  updateGoal: (data: { target_career?: string; goal_description?: string; experience_level?: string; hours_per_week?: number }) => Promise<void>;
  triggerAdaptation: (result: AdaptationResult) => void;
}

const LearnerContext = createContext<LearnerContextType | undefined>(undefined);

export const LearnerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [learner, setLearner] = useState<MeResponse | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLearnerAndDashboard = useCallback(async () => {
    const token = api.getToken();
    if (!token) {
      setLearner(null);
      setDashboard(null);
      setIsDemo(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const me = await api.getMe();
      setLearner(me);

      // Check demo state
      try {
        const demoState = await api.getDemoState();
        setIsDemo(demoState.is_demo);
      } catch {
        setIsDemo(false);
      }

      // Fetch dashboard
      const dash = await api.getDashboard(me.learner_id);
      setDashboard(dash);
    } catch (err: any) {
      console.error("Error loading learner profile:", err);
      // If 401 or token invalid, clear
      if (err.status === 401) {
        api.clearToken();
        setLearner(null);
        setDashboard(null);
      } else {
        setError(err.message || "Failed to load learner profile");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLearnerAndDashboard();
  }, [fetchLearnerAndDashboard]);

  const loginHandler = async (token: string, _learnerId: number) => {
    api.setToken(token);
    await fetchLearnerAndDashboard();
  };

  const logoutHandler = () => {
    api.clearToken();
    setLearner(null);
    setDashboard(null);
    setIsDemo(false);
  };

  const startDemoHandler = async () => {
    setIsLoading(true);
    try {
      const res = await api.startDemoSession();
      api.setToken(res.access_token);
      await fetchLearnerAndDashboard();
    } catch (err: any) {
      console.error("Error starting demo:", err);
      setError(err.message || "Could not start demo session");
    } finally {
      setIsLoading(false);
    }
  };

  const updateGoalHandler = async (data: {
    target_career?: string;
    goal_description?: string;
    experience_level?: string;
    hours_per_week?: number;
  }) => {
    setIsLoading(true);
    try {
      await api.updateGoal(data);
      await fetchLearnerAndDashboard();
    } catch (err: any) {
      console.error("Error updating goal:", err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const triggerAdaptationHandler = (adaptation: AdaptationResult) => {
    if (dashboard && learner) {
      setDashboard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          skill_mastery: adaptation.recommendations.map((rec) => ({
            skill_id: rec.skill_id,
            skill_name: rec.skill_id.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
            current_mastery: rec.current_mastery,
            target_mastery: rec.required_mastery,
            gap: rec.gap,
            status: rec.readiness,
          })),
          next_action: adaptation.roadmap.next_action,
          estimated_time_remaining: adaptation.roadmap.total_estimated_hours,
        };
      });
    }
  };

  return (
    <LearnerContext.Provider
      value={{
        learner,
        dashboard,
        isAuthenticated: !!learner,
        isDemo,
        isLoading,
        error,
        login: loginHandler,
        logout: logoutHandler,
        startDemo: startDemoHandler,
        refreshLearnerData: fetchLearnerAndDashboard,
        updateGoal: updateGoalHandler,
        triggerAdaptation: triggerAdaptationHandler,
      }}
    >
      {children}
    </LearnerContext.Provider>
  );
};

export const useLearner = () => {
  const ctx = useContext(LearnerContext);
  if (!ctx) throw new Error("useLearner must be used within a LearnerProvider");
  return ctx;
};
