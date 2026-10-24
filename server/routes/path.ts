import { Router, Request, Response } from "express";
import { generatePathData } from "../pathGenerator";
import { store } from "../store";

export const pathRouter = Router();

pathRouter.post("/generate", (req: Request, res: Response) => {
  const user = store.getUserFromToken(req.headers.authorization);
  const { current_skills, target_career, hours_per_week } = req.body;

  const resolvedTarget = target_career || user?.target_career || "genai_engineer";
  const resolvedHours = hours_per_week || user?.hours_per_week || 10;
  const resolvedSkills = current_skills || (user ? store.getSkillsForUser(user.id) : {});

  const result = generatePathData(resolvedSkills, resolvedTarget, resolvedHours);
  res.json(result);
});
