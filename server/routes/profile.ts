import { Router, Request, Response } from "express";
import { store } from "../store";

export const profileRouter = Router();

profileRouter.post("/create", (req: Request, res: Response) => {
  const profile = req.body;
  const user = store.getUserFromToken(req.headers.authorization);

  if (user) {
    if (profile.target_career) user.target_career = profile.target_career;
    if (profile.goal_description) user.goal_description = profile.goal_description;
    if (profile.experience_level) user.experience_level = profile.experience_level;
    if (profile.hours_per_week) user.hours_per_week = profile.hours_per_week;

    if (profile.skills && Array.isArray(profile.skills)) {
      for (const sk of profile.skills) {
        if (sk.skill_id && typeof sk.mastery === "number") {
          store.setSkillMastery(user.id, sk.skill_id, sk.mastery);
        }
      }
    }
  }

  res.json({
    message: "Profile created successfully",
    profile: {
      name: user?.name || profile.name || "Learner",
      target_career: user?.target_career || profile.target_career || "genai_engineer",
      goal_description: user?.goal_description || profile.goal_description,
      experience_level: user?.experience_level || profile.experience_level || "Intermediate",
      skills: profile.skills || [],
      completed_courses: profile.completed_courses || [],
      completed_projects: profile.completed_projects || [],
      interests: profile.interests || [],
      hours_per_week: user?.hours_per_week || profile.hours_per_week || 10,
    },
  });
});

profileRouter.post("/extract", (req: Request, res: Response) => {
  const { message } = req.body;
  const user = store.getUserFromToken(req.headers.authorization);

  // Parse natural language hints
  let target = user?.target_career || "genai_engineer";
  const lowerMsg = (message || "").toLowerCase();

  if (lowerMsg.includes("data sci")) target = "data_scientist";
  else if (lowerMsg.includes("ml") || lowerMsg.includes("machine learning")) target = "ml_engineer";
  else if (lowerMsg.includes("backend")) target = "backend_developer";
  else if (lowerMsg.includes("ai")) target = "ai_engineer";

  res.json({
    message: "Extracted profile from input message",
    profile: {
      name: user?.name || "Learner",
      target_career: target,
      goal_description: message,
      experience_level: "Intermediate",
      skills: [
        { skill_id: "python", mastery: 65, confidence: 0.8 },
        { skill_id: "machine_learning", mastery: 40, confidence: 0.6 },
      ],
      completed_courses: [],
      completed_projects: [],
      interests: ["AI", "LLMs"],
      hours_per_week: 10,
    },
  });
});

profileRouter.patch("/me", (req: Request, res: Response) => {
  const user = store.getUserFromToken(req.headers.authorization);
  if (!user) {
    res.status(401).json({ detail: "Not authenticated" });
    return;
  }

  const { name, target_career, goal_description, experience_level, hours_per_week } = req.body;

  if (name !== undefined) user.name = name;
  if (target_career !== undefined) user.target_career = target_career;
  if (goal_description !== undefined) user.goal_description = goal_description;
  if (experience_level !== undefined) user.experience_level = experience_level;
  if (hours_per_week !== undefined) user.hours_per_week = Number(hours_per_week);

  res.json({
    message: "Profile updated successfully",
    learner_id: user.id,
    name: user.name,
    target_career: user.target_career,
    goal: user.goal_description || `Master ${user.target_career}`,
    experience_level: user.experience_level,
    hours_per_week: user.hours_per_week,
  });
});
