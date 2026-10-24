import { Router, Request, Response } from "express";
import { store } from "../store";
import { generatePathData } from "../pathGenerator";

export const adaptationRouter = Router();

adaptationRouter.post("/recalculate", (req: Request, res: Response) => {
  const { learner_id, target_career, hours_per_week } = req.body;
  const user = store.getUserFromToken(req.headers.authorization) || store.users.get(learner_id);

  if (!user) {
    res.status(401).json({ detail: "User not found" });
    return;
  }

  const resolvedTarget = target_career || user.target_career || "genai_engineer";
  const resolvedHours = hours_per_week || user.hours_per_week || 10;
  const userSkills = store.getSkillsForUser(user.id);

  const pathData = generatePathData(userSkills, resolvedTarget, resolvedHours);

  // Cleared skills (skills where current_mastery >= required_mastery)
  const clearedSkills: string[] = [];
  for (const cs of store.careerSkills) {
    if (cs.career_id === resolvedTarget) {
      const cur = userSkills[cs.skill_id] || 0;
      if (cur >= cs.required_mastery) {
        clearedSkills.push(cs.skill_id);
      }
    }
  }

  res.json({
    learner_id: user.id,
    career_id: resolvedTarget,
    target_career: resolvedTarget,
    hours_per_week: resolvedHours,
    cleared_skills: clearedSkills,
    skill_gaps: pathData.skill_gaps,
    recommendations: pathData.recommendations,
    learning_path: pathData.learning_path,
    roadmap: pathData.roadmap,
  });
});
