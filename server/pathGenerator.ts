import { store } from "./store";

export interface SkillGap {
  skill_id: string;
  current_mastery: number;
  required_mastery: number;
  gap: number;
  importance: "critical" | "high" | "medium" | "low";
  priority_score: number;
}

export interface Recommendation {
  skill_id: string;
  current_mastery: number;
  required_mastery: number;
  gap: number;
  importance: "critical" | "high" | "medium" | "low";
  priority_score: number;
  prerequisites: string[];
  blocked_by: string[];
  readiness: "ready" | "blocked" | string;
}

export interface PathResource {
  id: string;
  title: string;
  type: string;
  skill_id: string;
  difficulty: string;
  estimated_hours: number;
  url?: string | null;
  description: string;
  tags: string[];
  recommendation_score: number;
}

export interface LearningPathStep {
  skill: string;
  skill_id: string;
  status: string;
  current_mastery: number;
  required_mastery: number;
  gap: number;
  priority: number;
  resources: PathResource[];
  prerequisites: string[];
}

export interface LearningPathPhase {
  phase: number;
  description: string;
  skills: Array<{
    skill: string;
    priority: number;
    prerequisite_depth: number;
  }>;
}

export interface LearningPath {
  learning_path: LearningPathStep[];
  phases: LearningPathPhase[];
  total_skills: number;
  ready_skills: number;
  blocked_skills: number;
}

export interface RoadmapSkill {
  skill_id: string;
  skill: string;
  current_mastery: number;
  required_mastery: number;
  gap: number;
  status: string;
  priority: number;
  resources: PathResource[];
  prerequisites: string[];
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  skills: string[];
}

export interface RoadmapPhase {
  id: string;
  title: string;
  description: string;
  skills: RoadmapSkill[];
  milestone: Milestone;
  estimated_hours: number;
}

export interface Roadmap {
  title: string;
  target_career: string;
  total_estimated_hours: number;
  estimated_weeks?: number;
  phases: RoadmapPhase[];
  next_action: string;
}

export interface PathGenerateOutput {
  skill_gaps: SkillGap[];
  recommendations: Recommendation[];
  learning_path: LearningPath;
  roadmap: Roadmap;
}

// Utility to format skill_id into nice readable Name
function formatSkillName(id: string): string {
  return id
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .replace("Llm", "LLM")
    .replace("Rag", "RAG")
    .replace("Ai", "AI")
    .replace("Api", "API")
    .replace("Apis", "APIs")
    .replace("Oop", "OOP")
    .replace("Dsa", "DSA")
    .replace("Mlops", "MLOps")
    .replace("Ml", "ML");
}

export function generatePathData(
  currentSkills: Record<string, number>,
  targetCareer: string = "genai_engineer",
  hoursPerWeek: number = 10
): PathGenerateOutput {
  // 1. Get career skills required
  const careerReqs = store.careerSkills.filter(
    (cs) => cs.career_id.toLowerCase() === targetCareer.toLowerCase()
  );

  const reqsMap = new Map<string, { required: number; importance: "critical" | "high" | "medium" | "low" }>();
  for (const cr of careerReqs) {
    reqsMap.set(cr.skill_id, { required: cr.required_mastery, importance: cr.importance });
  }

  // If career skills not found, fallback to default set
  if (reqsMap.size === 0) {
    reqsMap.set("python", { required: 70, importance: "critical" });
    reqsMap.set("machine_learning", { required: 60, importance: "high" });
    reqsMap.set("llm_fundamentals", { required: 75, importance: "critical" });
    reqsMap.set("rag_fundamentals", { required: 75, importance: "critical" });
    reqsMap.set("ai_agents", { required: 70, importance: "critical" });
  }

  // Build prerequisite map
  const prereqMap = new Map<string, string[]>();
  for (const p of store.prerequisites) {
    if (!prereqMap.has(p.skill_id)) {
      prereqMap.set(p.skill_id, []);
    }
    prereqMap.get(p.skill_id)!.push(p.prerequisite_skill_id);
  }

  // 2. Compute Skill Gaps
  const skillGaps: SkillGap[] = [];
  const importanceWeights = { critical: 4, high: 3, medium: 2, low: 1 };

  for (const [skillId, req] of reqsMap.entries()) {
    const curMastery = currentSkills[skillId] ?? 0;
    const gap = Math.max(0, req.required - curMastery);
    if (gap > 0) {
      const w = importanceWeights[req.importance] || 2;
      const priorityScore = gap * w;
      skillGaps.push({
        skill_id: skillId,
        current_mastery: curMastery,
        required_mastery: req.required,
        gap,
        importance: req.importance,
        priority_score: priorityScore,
      });
    }
  }

  // Sort skill gaps by priority score desc
  skillGaps.sort((a, b) => b.priority_score - a.priority_score);

  // 3. Compute Recommendations & Readiness
  const recommendations: Recommendation[] = [];
  let readyCount = 0;
  let blockedCount = 0;

  for (const sg of skillGaps) {
    const prereqs = prereqMap.get(sg.skill_id) || [];
    const blockedBy: string[] = [];

    for (const pr of prereqs) {
      const prMastery = currentSkills[pr] ?? 0;
      const prReq = reqsMap.get(pr)?.required ?? 50;
      if (prMastery < Math.min(prReq, 50)) {
        blockedBy.push(pr);
      }
    }

    const readiness = blockedBy.length === 0 ? "ready" : "blocked";
    if (readiness === "ready") readyCount++;
    else blockedCount++;

    recommendations.push({
      ...sg,
      prerequisites: prereqs,
      blocked_by: blockedBy,
      readiness,
    });
  }

  // Sort recommendations: ready skills first by priority_score desc, then blocked skills
  recommendations.sort((a, b) => {
    if (a.readiness === "ready" && b.readiness !== "ready") return -1;
    if (a.readiness !== "ready" && b.readiness === "ready") return 1;
    return b.priority_score - a.priority_score;
  });

  // Helper to match resources for a skill
  const getResourcesForSkill = (skillId: string): PathResource[] => {
    const matched = store.resources.filter((r) => r.skill_id === skillId);
    if (matched.length > 0) {
      return matched.map((r) => ({
        ...r,
        recommendation_score: 0.95,
      }));
    }
    // Fallback generic resource
    return [
      {
        id: `gen_res_${skillId}`,
        title: `${formatSkillName(skillId)} Mastery Course & Guide`,
        type: "course",
        skill_id: skillId,
        difficulty: "intermediate",
        estimated_hours: 6,
        description: `Comprehensive interactive guide and hands-on exercises to master ${formatSkillName(skillId)}.`,
        tags: [skillId, "core-skill"],
        recommendation_score: 0.9,
      },
    ];
  };

  // 4. Build Learning Path Steps
  const learningPathSteps: LearningPathStep[] = recommendations.map((rec, idx) => ({
    skill: formatSkillName(rec.skill_id),
    skill_id: rec.skill_id,
    status: rec.readiness,
    current_mastery: rec.current_mastery,
    required_mastery: rec.required_mastery,
    gap: rec.gap,
    priority: idx + 1,
    resources: getResourcesForSkill(rec.skill_id),
    prerequisites: rec.prerequisites,
  }));

  // Calculate prerequisite depth for phase allocation
  const getDepth = (skillId: string, visited = new Set<string>()): number => {
    if (visited.has(skillId)) return 0;
    visited.add(skillId);
    const prs = prereqMap.get(skillId) || [];
    if (prs.length === 0) return 0;
    let maxPrDepth = 0;
    for (const pr of prs) {
      maxPrDepth = Math.max(maxPrDepth, getDepth(pr, visited) + 1);
    }
    return maxPrDepth;
  };

  // Divide skills into 3 phases
  const phase1Skills: RoadmapSkill[] = [];
  const phase2Skills: RoadmapSkill[] = [];
  const phase3Skills: RoadmapSkill[] = [];

  for (const step of learningPathSteps) {
    const depth = getDepth(step.skill_id);
    const rmSkill: RoadmapSkill = {
      skill_id: step.skill_id,
      skill: step.skill,
      current_mastery: step.current_mastery,
      required_mastery: step.required_mastery,
      gap: step.gap,
      status: step.status,
      priority: step.priority,
      resources: step.resources,
      prerequisites: step.prerequisites,
    };

    if (depth <= 1 || step.status === "ready") {
      phase1Skills.push(rmSkill);
    } else if (depth <= 3) {
      phase2Skills.push(rmSkill);
    } else {
      phase3Skills.push(rmSkill);
    }
  }

  // Ensure every phase has at least 1 skill if total skills exist
  if (phase1Skills.length === 0 && learningPathSteps.length > 0) {
    phase1Skills.push(...learningPathSteps.slice(0, 2));
  }

  const calcHours = (skills: RoadmapSkill[]) =>
    skills.reduce((acc, s) => {
      const resHours = s.resources?.reduce((rAcc, r) => rAcc + (r.estimated_hours || 4), 0) || 5;
      return acc + resHours;
    }, 0);

  const phase1Hours = Math.max(8, calcHours(phase1Skills));
  const phase2Hours = Math.max(12, calcHours(phase2Skills));
  const phase3Hours = Math.max(16, calcHours(phase3Skills));
  const totalHours = phase1Hours + phase2Hours + phase3Hours;
  const estimatedWeeks = Math.ceil(totalHours / Math.max(1, hoursPerWeek));

  const careerName = store.careers.find((c) => c.id === targetCareer)?.name || formatSkillName(targetCareer);

  const phases: RoadmapPhase[] = [
    {
      id: "phase_1",
      title: "Phase 1: Core Foundations & Fundamentals",
      description: "Establish strong baseline concepts and complete prerequisites.",
      skills: phase1Skills,
      milestone: {
        id: "m_1",
        title: "Foundation Verified",
        description: `Pass core assessments for baseline prerequisites of ${careerName}.`,
        skills: phase1Skills.map((s) => s.skill_id),
      },
      estimated_hours: phase1Hours,
    },
    {
      id: "phase_2",
      title: "Phase 2: Core Engineering & Architecture",
      description: "Build deep practical capability, APIs, retrieval, and agents.",
      skills: phase2Skills,
      milestone: {
        id: "m_2",
        title: "Core Architecture Complete",
        description: "Successfully build integrated services and verify intermediate skills.",
        skills: phase2Skills.map((s) => s.skill_id),
      },
      estimated_hours: phase2Hours,
    },
    {
      id: "phase_3",
      title: "Phase 3: Advanced Specialization & Production Capstone",
      description: "Master production AI deployment, evaluation, and end-to-end capstone.",
      skills: phase3Skills,
      milestone: {
        id: "m_3",
        title: "Career Readiness Certified",
        description: `Complete capstone project and achieve career readiness for ${careerName}.`,
        skills: phase3Skills.map((s) => s.skill_id),
      },
      estimated_hours: phase3Hours,
    },
  ];

  const firstReady = recommendations.find((r) => r.readiness === "ready");
  const nextAction = firstReady
    ? `Start assessment or complete resources for ${formatSkillName(firstReady.skill_id)}`
    : "Review prerequisites and complete foundational resources";

  return {
    skill_gaps: skillGaps,
    recommendations,
    learning_path: {
      learning_path: learningPathSteps,
      phases: [
        { phase: 1, description: "Core Foundations", skills: phase1Skills.map((s) => ({ skill: s.skill, priority: s.priority, prerequisite_depth: 0 })) },
        { phase: 2, description: "Core Engineering", skills: phase2Skills.map((s) => ({ skill: s.skill, priority: s.priority, prerequisite_depth: 1 })) },
        { phase: 3, description: "Specialization & Capstone", skills: phase3Skills.map((s) => ({ skill: s.skill, priority: s.priority, prerequisite_depth: 2 })) },
      ],
      total_skills: learningPathSteps.length,
      ready_skills: readyCount,
      blocked_skills: blockedCount,
    },
    roadmap: {
      title: `${careerName} Adaptive Learning Roadmap`,
      target_career: targetCareer,
      total_estimated_hours: totalHours,
      estimated_weeks: estimatedWeeks,
      phases,
      next_action: nextAction,
    },
  };
}
