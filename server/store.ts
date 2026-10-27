import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const JWT_SECRET = process.env.AUTH_SECRET_KEY || "pathfinder-jwt-secret-key-2026-studio";

export const DEMO_CREDENTIALS = {
  email: "demo@pathfinder.ai",
  password: "demo1234",
};

// Data interfaces
export interface Career {
  id: string;
  name: string;
  description: string;
}

export interface CareerSkill {
  career_id: string;
  skill_id: string;
  required_mastery: number;
  importance: "critical" | "high" | "medium" | "low";
}

export interface Prerequisite {
  skill_id: string;
  prerequisite_skill_id: string;
  type: "hard" | "soft";
}

export interface Resource {
  id: string;
  title: string;
  type: string;
  skill_id: string;
  difficulty: string;
  estimated_hours: number;
  url?: string | null;
  description: string;
  tags: string[];
}

export interface AssessmentQuestion {
  question_id: string;
  skill_id: string;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  difficulty: string;
}

export interface User {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  target_career: string;
  goal_description?: string | null;
  experience_level: string;
  hours_per_week: number;
}

export interface SkillMasteryRecord {
  skill_id: string;
  mastery: number; // 0..100
  recorded_at: string;
}

export interface ActivityLog {
  id: number;
  learner_id: number;
  resource_id: string;
  activity_type: string;
  started_at: string;
  completed_at?: string | null;
}

export interface AssessmentRecord {
  id: number;
  learner_id: number;
  skill_id: string;
  num_questions: number;
  questions: AssessmentQuestion[];
  status: "started" | "submitted";
  submitted_at?: string | null;
  percentage?: number;
  correct?: number;
  total?: number;
  previous_mastery?: number;
  new_mastery?: number;
  feedback?: any[];
}

export interface ResetToken {
  token: string;
  email: string;
  expires_at: number;
}

// Global In-Memory Stores & Seed Loaders
class Store {
  careers: Career[] = [];
  careerSkills: CareerSkill[] = [];
  prerequisites: Prerequisite[] = [];
  resources: Resource[] = [];
  assessments: AssessmentQuestion[] = [];

  users: Map<number, User> = new Map();
  userByEmail: Map<string, User> = new Map();
  userSkills: Map<number, Map<string, number>> = new Map(); // learner_id -> (skill_id -> mastery)
  userActivities: Map<number, Map<string, { status: "not_started" | "in_progress" | "completed"; started_at?: string; completed_at?: string }>> = new Map();
  assessmentSessions: Map<number, AssessmentRecord> = new Map();
  resetTokens: Map<string, ResetToken> = new Map();

  nextUserId = 1000;
  nextAssessmentId = 5000;

  constructor() {
    this.loadSeedData();
    this.seedDemoUser();
  }

  private seedDemoUser() {
    const email = DEMO_CREDENTIALS.email;
    if (this.userByEmail.has(email)) return;

    const user: User = {
      id: 101,
      email,
      password_hash: bcrypt.hashSync(DEMO_CREDENTIALS.password, 10),
      name: "Demo Learner",
      target_career: "genai_engineer",
      goal_description: "Ship a production RAG assistant for an internal knowledge base.",
      experience_level: "Intermediate",
      hours_per_week: 10,
    };

    this.users.set(user.id, user);
    this.userByEmail.set(user.email, user);
    this.userSkills.set(user.id, new Map([
      ["python", 62],
      ["llm_fundamentals", 48],
      ["machine_learning", 30],
    ]));
    this.userActivities.set(user.id, new Map([
      ["res_python_1", { status: "completed", started_at: "2026-10-14T09:00:00.000Z", completed_at: "2026-10-19T18:30:00.000Z" }],
      ["res_llm_1", { status: "in_progress", started_at: "2026-10-21T08:15:00.000Z" }],
      ["res_ml_1", { status: "not_started" }],
    ]));
  }

  private loadSeedData() {
    try {
      const dataDir = path.join(process.cwd(), "server", "data");
      
      if (fs.existsSync(path.join(dataDir, "careers.json"))) {
        this.careers = JSON.parse(fs.readFileSync(path.join(dataDir, "careers.json"), "utf-8"));
      }
      if (fs.existsSync(path.join(dataDir, "career_skills.json"))) {
        this.careerSkills = JSON.parse(fs.readFileSync(path.join(dataDir, "career_skills.json"), "utf-8"));
      }
      if (fs.existsSync(path.join(dataDir, "prerequisites.json"))) {
        this.prerequisites = JSON.parse(fs.readFileSync(path.join(dataDir, "prerequisites.json"), "utf-8"));
      }
      if (fs.existsSync(path.join(dataDir, "resources.json"))) {
        this.resources = JSON.parse(fs.readFileSync(path.join(dataDir, "resources.json"), "utf-8"));
      }
      if (fs.existsSync(path.join(dataDir, "assessments.json"))) {
        this.assessments = JSON.parse(fs.readFileSync(path.join(dataDir, "assessments.json"), "utf-8"));
      }
    } catch (err) {
      console.error("Error loading seed data:", err);
    }
  }

  generateToken(user: User): string {
    return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
  }

  verifyToken(token: string): { sub: number; email: string } | null {
    try {
      return (jwt.verify(token, JWT_SECRET) as unknown) as { sub: number; email: string };
    } catch {
      return null;
    }
  }

  getUserFromToken(authHeader?: string): User | null {
    if (!authHeader) return null;
    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") return null;
    const payload = this.verifyToken(parts[1]);
    if (!payload) return null;
    return this.users.get(payload.sub) || null;
  }

  getSkillsForUser(userId: number): Record<string, number> {
    const userMap = this.userSkills.get(userId);
    if (!userMap) return {};
    const res: Record<string, number> = {};
    for (const [k, v] of userMap.entries()) {
      res[k] = v;
    }
    return res;
  }

  setSkillMastery(userId: number, skillId: string, mastery: number) {
    let userMap = this.userSkills.get(userId);
    if (!userMap) {
      userMap = new Map();
      this.userSkills.set(userId, userMap);
    }
    userMap.set(skillId, Math.min(100, Math.max(0, mastery)));
  }

  getActivityState(userId: number): Map<string, { status: "not_started" | "in_progress" | "completed"; started_at?: string; completed_at?: string }> {
    let userActs = this.userActivities.get(userId);
    if (!userActs) {
      userActs = new Map();
      this.userActivities.set(userId, userActs);
    }
    return userActs;
  }
}

export const store = new Store();
