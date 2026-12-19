import { Router, Request, Response } from "express";
import { store } from "../store";
import { generatePathData } from "../pathGenerator";

export const progressRouter = Router();

progressRouter.post("/activity", (req: Request, res: Response) => {
  const { learner_id, resource_id, activity_type } = req.body;
  const user = store.getUserFromToken(req.headers.authorization) || store.users.get(learner_id);

  if (!user) {
    res.status(401).json({ detail: "User not found" });
    return;
  }

  const userActs = store.getActivityState(user.id);
  const current = userActs.get(resource_id);

  if (!current || current.status === "not_started") {
    userActs.set(resource_id, {
      status: "in_progress",
      started_at: new Date().toISOString(),
    });
  }

  res.json({
    message: "Activity logged",
    activity_id: Math.floor(Math.random() * 9000) + 1000,
    activity_type: activity_type || "view",
    started_at: new Date().toISOString(),
  });
});

progressRouter.post("/complete", (req: Request, res: Response) => {
  const { learner_id, resource_id } = req.body;
  const user = store.getUserFromToken(req.headers.authorization) || store.users.get(learner_id);

  if (!user) {
    res.status(401).json({ detail: "User not found" });
    return;
  }

  const userActs = store.getActivityState(user.id);
  userActs.set(resource_id, {
    status: "completed",
    completed_at: new Date().toISOString(),
  });

  // Find resource skill
  const resObj = store.resources.find((r) => r.id === resource_id);
  if (resObj) {
    const curMastery = store.getSkillsForUser(user.id)[resObj.skill_id] || 0;
    store.setSkillMastery(user.id, resObj.skill_id, curMastery + 20);
  }

  // Recalculate progress
  const pathData = generatePathData(store.getSkillsForUser(user.id), user.target_career, user.hours_per_week);
  const totalRes = pathData.learning_path.learning_path.reduce((acc, s) => acc + (s.resources?.length || 1), 0);
  let completedRes = 0;
  for (const act of userActs.values()) {
    if (act.status === "completed") completedRes++;
  }

  const progressPercent = totalRes > 0 ? Math.round((completedRes / totalRes) * 100) : 50;

  res.json({
    message: "Resource completed successfully",
    resource_id,
    progress_percent: Math.min(100, progressPercent),
    status: "completed",
  });
});

progressRouter.get("/dashboard/:learnerId", (req: Request, res: Response) => {
  const learnerId = Number(req.params.learnerId);
  const user = store.users.get(learnerId) || store.getUserFromToken(req.headers.authorization);

  if (!user) {
    res.status(404).json({ detail: "Learner not found" });
    return;
  }

  const userSkills = store.getSkillsForUser(user.id);
  const pathData = generatePathData(userSkills, user.target_career, user.hours_per_week);
  const userActs = store.getActivityState(user.id);

  let totalResources = 0;
  let completedResources = 0;
  let inProgressResources = 0;

  for (const step of pathData.learning_path.learning_path) {
    for (const r of step.resources) {
      totalResources++;
      const st = userActs.get(r.id)?.status;
      if (st === "completed") completedResources++;
      else if (st === "in_progress") inProgressResources++;
    }
  }

  if (totalResources === 0) totalResources = 10;
  const notStartedResources = Math.max(0, totalResources - completedResources - inProgressResources);
  const overallProgress = Math.round((completedResources / totalResources) * 100);

  // Skill mastery list
  const skillMastery = pathData.recommendations.map((rec) => ({
    skill_id: rec.skill_id,
    skill_name: rec.skill_id.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
    current_mastery: rec.current_mastery,
    target_mastery: rec.required_mastery,
    gap: rec.gap,
    status: rec.readiness,
  }));

  // Milestones
  const milestones = pathData.roadmap.phases.map((p) => ({
    skill_id: p.milestone.skills[0] || p.id,
    mastery: 80,
    source: "assessment",
    recorded_at: new Date().toISOString(),
  }));

  res.json({
    learner_id: user.id,
    overall_progress: overallProgress,
    progress_bar: `[${"=".repeat(Math.floor(overallProgress / 5))}${"-".repeat(20 - Math.floor(overallProgress / 5))}] ${overallProgress}%`,
    total_resources: totalResources,
    completed_resources: completedResources,
    in_progress_resources: inProgressResources,
    not_started_resources: notStartedResources,
    skill_mastery: skillMastery,
    milestones: milestones,
    next_action: pathData.roadmap.next_action,
    estimated_time_remaining: pathData.roadmap.total_estimated_hours,
    hours_per_week: user.hours_per_week,
  });
});

progressRouter.get("/:learnerId/skills", (req: Request, res: Response) => {
  const learnerId = Number(req.params.learnerId);
  const user = store.users.get(learnerId) || store.getUserFromToken(req.headers.authorization);

  if (!user) {
    res.status(404).json({ detail: "Learner not found" });
    return;
  }

  const userSkills = store.getSkillsForUser(user.id);
  const pathData = generatePathData(userSkills, user.target_career, user.hours_per_week);

  const resList = pathData.recommendations.map((rec) => ({
    skill_id: rec.skill_id,
    skill_name: rec.skill_id.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
    current_mastery: rec.current_mastery,
    target_mastery: rec.required_mastery,
    gap: rec.gap,
    status: rec.readiness,
  }));

  res.json(resList);
});

progressRouter.get("/notifications/:learnerId", (req: Request, res: Response) => {
  const learnerId = Number(req.params.learnerId);
  res.json([
    {
      id: 1,
      learner_id: learnerId,
      title: "Prerequisite Ready",
      message: "You have unlocked LLM Fundamentals based on Python mastery!",
      type: "next_action",
      is_read: false,
      created_at: new Date().toISOString(),
    },
    {
      id: 2,
      learner_id: learnerId,
      title: "Weekly Learning Target",
      message: "Keep up your 10h/week streak to stay on track.",
      type: "reminder",
      is_read: true,
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ]);
});

progressRouter.get("/certificate/:learnerId", (req: Request, res: Response) => {
  const learnerId = Number(req.params.learnerId);
  const user = store.users.get(learnerId) || store.getUserFromToken(req.headers.authorization);

  res.json({
    learner_name: user?.name || "Alex Vance",
    target_career: user?.target_career || "GenAI Engineer",
    completion_percent: 100,
    skills_completed: ["Python", "LLMs", "RAG Systems", "AI Agents"],
    completion_date: new Date().toISOString().split("T")[0],
    certificate_id: `CERT-PATHFINDER-${learnerId}-2026`,
    verified: true,
  });
});
