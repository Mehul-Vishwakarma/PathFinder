import { Router, Request, Response } from "express";
import { generateAIExplain, generateAITutorAnswer } from "../geminiTutor";
import { store } from "../store";

export const aiRouter = Router();

aiRouter.post("/explain", async (req: Request, res: Response) => {
  const { learner_id, target_career, skill_id, focus } = req.body;
  const user = store.getUserFromToken(req.headers.authorization) || store.users.get(learner_id);

  const resolvedCareer = target_career || user?.target_career || "GenAI Engineer";
  const answer = await generateAIExplain(resolvedCareer, skill_id || "genai_core", focus);

  res.json({
    learner_id: user?.id || learner_id || 101,
    target_career: resolvedCareer,
    skill_id: skill_id || "genai_core",
    answer,
    context: {
      focus: focus || "general",
      hours_per_week: user?.hours_per_week || 10,
    },
  });
});

aiRouter.post("/tutor", async (req: Request, res: Response) => {
  const { learner_id, target_career, question, skill_id } = req.body;
  const user = store.getUserFromToken(req.headers.authorization) || store.users.get(learner_id);

  const resolvedCareer = target_career || user?.target_career || "GenAI Engineer";
  const answer = await generateAITutorAnswer(resolvedCareer, question || "How do I start?", skill_id);

  res.json({
    learner_id: user?.id || learner_id || 101,
    target_career: resolvedCareer,
    skill_id: skill_id || null,
    answer,
    context: {
      question: question || "",
      learner_level: user?.experience_level || "Intermediate",
    },
  });
});
