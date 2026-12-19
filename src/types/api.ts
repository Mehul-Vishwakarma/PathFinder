/**
  * PathFinder API types.
  */

export interface LearnerSkill {
  skill_id: string;
  mastery: number; // 0..100
  confidence: number; // 0..1
}

export interface LearnerProfile {
  name?: string | null;
  target_career: string;
  goal_description?: string | null;
  experience_level?: string | null;
  skills: LearnerSkill[];
  completed_courses: string[];
  completed_projects: string[];
  interests: string[];
  hours_per_week?: number | null;
  deadline?: string | null;
  learning_preference?: string | null;
}

export interface ProfileResponse {
  message: string;
  profile: LearnerProfile;
}

export type Importance = "critical" | "high" | "medium" | "low";
export type Readiness = "ready" | "blocked";

export interface SkillGap {
  skill_id: string;
  current_mastery: number;
  required_mastery: number;
  gap: number;
  importance: Importance;
  priority_score: number;
}

export interface Recommendation {
  skill_id: string;
  current_mastery: number;
  required_mastery: number;
  gap: number;
  importance: Importance;
  priority_score: number;
  prerequisites: string[];
  blocked_by: string[];
  readiness: Readiness;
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
  status: Readiness;
  current_mastery?: number;
  required_mastery?: number;
  gap?: number;
  priority: number;
  resources: PathResource[];
  prerequisites?: string[];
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
  skill?: string;
  current_mastery?: number;
  target_mastery?: number;
  required_mastery?: number;
  gap?: number;
  status?: Readiness;
  priority?: number;
  resources?: PathResource[];
  prerequisites?: string[];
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
  estimated_weeks?: number | null;
  phases: RoadmapPhase[];
  next_action: string;
}

export interface PathGenerateRequest {
  current_skills: Record<string, number>;
  career_requirements?: Array<{
    skill_id: string;
    required_mastery: number;
    importance?: Importance;
  }>;
  target_career?: string | null;
  hours_per_week?: number;
}

export interface PathGenerateResponse {
  skill_gaps: SkillGap[];
  recommendations: Recommendation[];
  learning_path: LearningPath;
  roadmap: Roadmap;
}

export interface SkillMastery {
  skill_id: string;
  skill_name: string;
  current_mastery: number;
  target_mastery: number;
  gap: number;
  status: Readiness;
}

export interface MilestoneRecord {
  skill_id: string;
  mastery: number;
  source: string;
  recorded_at: string | null;
}

export interface ActivityResponse {
  message: string;
  activity_id: number;
  activity_type: string;
  started_at: string | null;
}

export interface CompleteResponse {
  message: string;
  resource_id: string;
  progress_percent: number;
  status: string;
}

export interface LearnerProgress {
  learner_id: number;
  overall_progress: number;
  total_resources: number;
  completed_resources: number;
  in_progress_resources: number;
  not_started_resources: number;
  milestones: MilestoneRecord[];
  next_action: string;
}

export interface Dashboard {
  learner_id: number;
  overall_progress: number;
  progress_bar: string;
  total_resources: number;
  completed_resources: number;
  in_progress_resources: number;
  not_started_resources: number;
  skill_mastery: SkillMastery[];
  milestones: MilestoneRecord[];
  next_action: string;
  estimated_time_remaining: number;
  hours_per_week?: number;
}

export interface Notification {
  id: number;
  learner_id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string | null;
}

export interface Certificate {
  learner_name: string;
  target_career: string;
  completion_percent: number;
  skills_completed: string[];
  completion_date: string;
  certificate_id: string;
  verified: boolean;
}

export interface ActivityRequest {
  learner_id: number;
  resource_id: string;
  activity_type: string;
}

export interface CompleteRequest {
  learner_id: number;
  resource_id: string;
}

export interface AssessmentStartRequest {
  learner_id: number;
  skill_id: string;
  num_questions?: number;
  target_career?: string | null;
}

export interface QuestionPublic {
  question_id: string;
  skill_id: string;
  question: string;
  options: string[];
  difficulty: string;
}

export interface AssessmentStartResponse {
  assessment_id: number;
  learner_id: number;
  skill_id: string;
  num_questions: number;
  questions: QuestionPublic[];
}

export interface AnswerItem {
  question_id: string;
  selected_index: number;
}

export interface AssessmentSubmitRequest {
  assessment_id: number;
  answers: AnswerItem[];
  target_career?: string | null;
  hours_per_week?: number;
}

export interface QuestionFeedback {
  question_id: string;
  correct: boolean;
  selected_index?: number | null;
  correct_index: number;
  explanation: string;
}

export interface AdaptationResult {
  learner_id: number;
  career_id: string;
  target_career: string;
  hours_per_week: number;
  cleared_skills: string[];
  skill_gaps: SkillGap[];
  recommendations: Recommendation[];
  learning_path: LearningPath;
  roadmap: Roadmap;
}

export interface AssessmentResult {
  assessment_id: number;
  learner_id: number;
  skill_id: string;
  correct: number;
  incorrect: number;
  total: number;
  percentage: number;
  previous_mastery: number;
  new_mastery: number;
  required_mastery: number;
  gap_before: number;
  gap_after: number;
  status: "ready" | "needs_work";
  feedback: QuestionFeedback[];
  adaptation?: AdaptationResult | null;
}

export interface AssessmentDetail {
  assessment_id: number;
  learner_id: number;
  skill_id: string;
  status: "started" | "submitted";
  num_questions: number;
  questions: QuestionPublic[];
  percentage?: number | null;
  submitted_at?: string | null;
}

export interface RecalculateRequest {
  learner_id: number;
  target_career: string;
  hours_per_week?: number;
}

export interface AIExplainRequest {
  learner_id: number;
  target_career: string;
  skill_id: string;
  hours_per_week?: number;
  focus?: string | null;
}

export interface AITutorRequest {
  learner_id: number;
  target_career: string;
  question: string;
  skill_id?: string | null;
  hours_per_week?: number;
}

export interface AIResponse {
  learner_id: number;
  target_career: string;
  skill_id?: string | null;
  answer: string;
  context: Record<string, unknown>;
}

export interface HealthResponse {
  status: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name?: string | null;
  target_career?: string;
  goal_description?: string | null;
  experience_level?: string | null;
  hours_per_week?: number | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  learner_id: number;
}

export interface MeResponse {
  learner_id: number;
  email?: string | null;
  name: string;
  goal: string;
  experience_level: string;
  hours_per_week: number;
  target_career?: string | null;
}

export interface GoalUpdateRequest {
  name?: string;
  target_career?: string;
  goal_description?: string;
  experience_level?: string;
  hours_per_week?: number;
}

export interface GoalUpdateResponse {
  message: string;
  learner_id: number;
  name: string;
  target_career: string;
  goal: string;
  experience_level: string;
  hours_per_week: number;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}

export interface GenericMessageResponse {
  message: string;
}

export interface DemoStateResponse {
  learner_id: number;
  is_demo: boolean;
}

export interface ContactRequest {
  name: string;
  email: string;
  company?: string;
  role?: string;
  message: string;
  /** Honeypot field - must stay empty for real submissions. */
  website?: string;
}

export interface ContactResponse {
  message: string;
  delivered?: boolean;
}
