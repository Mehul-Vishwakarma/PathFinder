import { Router, Request, Response } from "express";
import { store, AssessmentRecord } from "../store";
import { generatePathData } from "../pathGenerator";

export const assessmentRouter = Router();

assessmentRouter.post("/start", (req: Request, res: Response) => {
  const { learner_id, skill_id, num_questions, target_career } = req.body;
  const user = store.getUserFromToken(req.headers.authorization) || store.users.get(learner_id);

  if (!user) {
    res.status(401).json({ detail: "User not found" });
    return;
  }

  // Filter questions for the given skill
  const skillQs = store.assessments.filter((q) => q.skill_id === skill_id);
  const qLimit = Math.min(num_questions || 5, skillQs.length || 5);

  let selectedQs = skillQs.slice(0, qLimit);

  // Fallback questions if none in assessments.json for this skill
  if (selectedQs.length === 0) {
    const formatted = skill_id.split("_").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    selectedQs = [
      {
        question_id: `q_${skill_id}_1`,
        skill_id,
        question: `What is the primary objective when designing systems around ${formatted}?`,
        options: [
          `To minimize architectural complexity and ensure deterministic behavior.`,
          `To maximize memory allocation without validation.`,
          `To bypass error handling protocols.`,
          `To avoid modular component boundaries.`,
        ],
        correct_index: 0,
        explanation: `${formatted} emphasizes clean modular architecture and predictable output validation.`,
        difficulty: "intermediate",
      },
      {
        question_id: `q_${skill_id}_2`,
        skill_id,
        question: `Which metric is most critical when evaluating ${formatted} performance in production?`,
        options: [
          `File count on disk.`,
          `Latency, accuracy, and system reliability under load.`,
          `CSS stylesheet rendering speed.`,
          `Database index creation timestamp.`,
        ],
        correct_index: 1,
        explanation: `Production performance depends directly on response latency, accuracy, and throughput stability.`,
        difficulty: "intermediate",
      },
      {
        question_id: `q_${skill_id}_3`,
        skill_id,
        question: `How should prerequisite dependencies be handled before implementing ${formatted}?`,
        options: [
          `Ignore dependencies and proceed directly.`,
          `Ensure baseline proficiency in required foundational skills first.`,
          `Delete previous test cases.`,
          `Disable error logging.`,
        ],
        correct_index: 1,
        explanation: `Verifying prerequisites prevents knowledge gaps and speeds up mastery acquisition.`,
        difficulty: "intermediate",
      },
    ];
  }

  const assessmentId = store.nextAssessmentId++;
  const session: AssessmentRecord = {
    id: assessmentId,
    learner_id: user.id,
    skill_id,
    num_questions: selectedQs.length,
    questions: selectedQs,
    status: "started",
  };

  store.assessmentSessions.set(assessmentId, session);

  // Strip correct_index and explanation for public response
  const publicQuestions = selectedQs.map((q) => ({
    question_id: q.question_id,
    skill_id: q.skill_id,
    question: q.question,
    options: q.options,
    difficulty: q.difficulty,
  }));

  res.json({
    assessment_id: assessmentId,
    learner_id: user.id,
    skill_id,
    num_questions: selectedQs.length,
    questions: publicQuestions,
  });
});

assessmentRouter.post("/submit", (req: Request, res: Response) => {
  const { assessment_id, answers, target_career, hours_per_week } = req.body;
  const session = store.assessmentSessions.get(assessment_id);

  if (!session) {
    res.status(404).json({ detail: "Assessment session not found" });
    return;
  }

  const user = store.users.get(session.learner_id);
  if (!user) {
    res.status(404).json({ detail: "Learner not found" });
    return;
  }

  let correctCount = 0;
  const feedbackList: any[] = [];

  for (const q of session.questions) {
    const userAns = answers?.find((a: any) => a.question_id === q.question_id);
    const isCorrect = userAns !== undefined && userAns.selected_index === q.correct_index;
    if (isCorrect) correctCount++;

    feedbackList.push({
      question_id: q.question_id,
      correct: isCorrect,
      selected_index: userAns?.selected_index ?? null,
      correct_index: q.correct_index,
      explanation: q.explanation,
    });
  }

  const percentage = Math.round((correctCount / (session.questions.length || 1)) * 100);
  const curSkills = store.getSkillsForUser(user.id);
  const prevMastery = curSkills[session.skill_id] || 30;

  // Compute new mastery
  let masteryDelta = 0;
  if (percentage >= 80) masteryDelta = 25;
  else if (percentage >= 50) masteryDelta = 15;
  else masteryDelta = 5;

  const newMastery = Math.min(100, prevMastery + masteryDelta);
  store.setSkillMastery(user.id, session.skill_id, newMastery);

  session.status = "submitted";
  session.submitted_at = new Date().toISOString();
  session.percentage = percentage;
  session.correct = correctCount;
  session.total = session.questions.length;
  session.previous_mastery = prevMastery;
  session.new_mastery = newMastery;
  session.feedback = feedbackList;

  // Path adaptation
  const resolvedTarget = target_career || user.target_career;
  const resolvedHours = hours_per_week || user.hours_per_week;
  const adaptation = generatePathData(store.getSkillsForUser(user.id), resolvedTarget, resolvedHours);

  const reqMastery = store.careerSkills.find(
    (cs) => cs.career_id === resolvedTarget && cs.skill_id === session.skill_id
  )?.required_mastery || 70;

  const gapBefore = Math.max(0, reqMastery - prevMastery);
  const gapAfter = Math.max(0, reqMastery - newMastery);

  res.json({
    assessment_id: session.id,
    learner_id: user.id,
    skill_id: session.skill_id,
    correct: correctCount,
    incorrect: session.questions.length - correctCount,
    total: session.questions.length,
    percentage,
    previous_mastery: prevMastery,
    new_mastery: newMastery,
    required_mastery: reqMastery,
    gap_before: gapBefore,
    gap_after: gapAfter,
    status: gapAfter === 0 ? "ready" : "needs_work",
    feedback: feedbackList,
    adaptation: {
      learner_id: user.id,
      career_id: resolvedTarget,
      target_career: resolvedTarget,
      hours_per_week: resolvedHours,
      cleared_skills: gapAfter === 0 ? [session.skill_id] : [],
      skill_gaps: adaptation.skill_gaps,
      recommendations: adaptation.recommendations,
      learning_path: adaptation.learning_path,
      roadmap: adaptation.roadmap,
    },
  });
});

assessmentRouter.get("/:id", (req: Request, res: Response) => {
  const assessmentId = Number(req.params.id);
  const session = store.assessmentSessions.get(assessmentId);

  if (!session) {
    res.status(404).json({ detail: "Assessment session not found" });
    return;
  }

  const publicQuestions = session.questions.map((q) => ({
    question_id: q.question_id,
    skill_id: q.skill_id,
    question: q.question,
    options: q.options,
    difficulty: q.difficulty,
  }));

  res.json({
    assessment_id: session.id,
    learner_id: session.learner_id,
    skill_id: session.skill_id,
    status: session.status,
    num_questions: session.num_questions,
    questions: publicQuestions,
    percentage: session.percentage ?? null,
    submitted_at: session.submitted_at ?? null,
  });
});

assessmentRouter.get("/:id/result", (req: Request, res: Response) => {
  const assessmentId = Number(req.params.id);
  const session = store.assessmentSessions.get(assessmentId);

  if (!session || session.status !== "submitted") {
    res.status(404).json({ detail: "Assessment result not found or not yet submitted" });
    return;
  }

  const user = store.users.get(session.learner_id);
  const reqMastery = store.careerSkills.find(
    (cs) => cs.career_id === user?.target_career && cs.skill_id === session.skill_id
  )?.required_mastery || 70;

  res.json({
    assessment_id: session.id,
    learner_id: session.learner_id,
    skill_id: session.skill_id,
    correct: session.correct || 0,
    incorrect: (session.total || 0) - (session.correct || 0),
    total: session.total || 0,
    percentage: session.percentage || 0,
    previous_mastery: session.previous_mastery || 0,
    new_mastery: session.new_mastery || 0,
    required_mastery: reqMastery,
    gap_before: Math.max(0, reqMastery - (session.previous_mastery || 0)),
    gap_after: Math.max(0, reqMastery - (session.new_mastery || 0)),
    status: (session.new_mastery || 0) >= reqMastery ? "ready" : "needs_work",
    feedback: session.feedback || [],
  });
});
