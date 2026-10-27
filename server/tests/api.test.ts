import { describe, it, expect } from "vitest";
import request from "supertest";

import { createApiApp } from "../app";
import { DEMO_CREDENTIALS } from "../store";

const app = createApiApp();

let userSeq = 0;

const signUp = async (overrides: Record<string, unknown> = {}) => {
  const email = `user_${Date.now()}_${userSeq++}@example.com`;
  const res = await request(app)
    .post("/api/auth/register")
    .send({ email, password: "secret123", name: "Test User", ...overrides });

  return {
    email,
    response: res,
    token: res.body.access_token as string,
    learnerId: res.body.learner_id as number,
  };
};

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe("health", () => {
  it("returns a healthy status", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "healthy" });
  });
});

describe("auth", () => {
  it("registers, logs in, and reads the profile", async () => {
    const { email, response } = await signUp();
    expect(response.status).toBe(200);
    expect(response.body.access_token).toBeTruthy();

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "secret123" });
    expect(login.status).toBe(200);
    expect(login.body.learner_id).toBe(response.body.learner_id);

    const me = await request(app)
      .get("/api/auth/me")
      .set(auth(login.body.access_token));
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(email);
    expect(me.body.target_career).toBeTruthy();
  });

  it("rejects duplicate registration", async () => {
    const { email } = await signUp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email, password: "secret123" });
    expect(res.status).toBe(400);
  });

  it("rejects a wrong password", async () => {
    const { email } = await signUp();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "nope" });
    expect(res.status).toBe(401);
  });

  it("rejects registration without credentials", async () => {
    const res = await request(app).post("/api/auth/register").send({});
    expect(res.status).toBe(400);
  });

  it("rejects /api/auth/me without a token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("completes the password reset flow in dev", async () => {
    const { email } = await signUp();

    const forgot = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.message).toBeTruthy();
    expect(typeof forgot.body.dev_reset_token).toBe("string");

    const token = forgot.body.dev_reset_token;
    const check = await request(app)
      .get("/api/auth/reset-password")
      .query({ token });
    expect(check.status).toBe(200);

    const reset = await request(app)
      .post("/api/auth/reset-password")
      .send({ token, new_password: "newpass123" });
    expect(reset.status).toBe(200);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "newpass123" });
    expect(login.status).toBe(200);
  });

  it("does not leak whether an email exists on reset request", async () => {
    const known = await signUp();
    const knownRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: known.email });
    const unknownRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "nobody_here@example.com" });

    expect(knownRes.status).toBe(200);
    expect(unknownRes.status).toBe(200);
    expect(knownRes.body.message).toBe(unknownRes.body.message);
  });

  it("rejects an invalid reset token", async () => {
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "bogus", new_password: "whatever123" });
    expect(res.status).toBe(400);
  });
});

describe("demo account", () => {
  it("logs in with the seeded demo credentials and has progress", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: DEMO_CREDENTIALS.email, password: DEMO_CREDENTIALS.password });

    expect(login.status).toBe(200);
    expect(login.body.learner_id).toBe(101);

    const dashboard = await request(app)
      .get(`/api/progress/dashboard/${login.body.learner_id}`)
      .set(auth(login.body.access_token));

    expect(dashboard.status).toBe(200);
    expect(dashboard.body.skill_mastery.length).toBeGreaterThan(0);
  });
});

describe("path generation", () => {
  const payload = {
    target_career: "genai_engineer",
    hours_per_week: 10,
    current_skills: { python: 50 },
  };

  it("generates gaps, a roadmap, and phases", async () => {
    const res = await request(app).post("/api/path/generate").send(payload);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.skill_gaps)).toBe(true);
    expect(res.body.skill_gaps.length).toBeGreaterThan(0);
    expect(res.body.learning_path.total_skills).toBeGreaterThan(0);
    expect(Array.isArray(res.body.learning_path.phases)).toBe(true);
    expect(res.body.learning_path.phases.length).toBe(3);
    expect(Array.isArray(res.body.recommendations)).toBe(true);
    expect(res.body.roadmap).toBeTruthy();
  });

  it("is deterministic for identical input", async () => {
    const [a, b] = await Promise.all([
      request(app).post("/api/path/generate").send(payload),
      request(app).post("/api/path/generate").send(payload),
    ]);
    expect(a.status).toBe(200);
    expect(a.body).toEqual(b.body);
  });

  it("never produces negative gaps", async () => {
    const res = await request(app)
      .post("/api/path/generate")
      .send({ ...payload, current_skills: { python: 100 } });

    expect(res.status).toBe(200);
    for (const gap of res.body.skill_gaps) {
      expect(gap.gap).toBeGreaterThanOrEqual(0);
      expect(gap.gap).toBeLessThanOrEqual(gap.required_mastery);
      expect(gap.current_mastery).toBeGreaterThanOrEqual(0);
    }
  });

  it("builds a path for a registered learner", async () => {
    const { token } = await signUp({ target_career: "ml_engineer", hours_per_week: 5 });
    const res = await request(app)
      .post("/api/path/generate")
      .set(auth(token))
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.learning_path.total_skills).toBeGreaterThan(0);
  });
});

describe("assessments", () => {
  it("starts an assessment without leaking answers", async () => {
    const { token } = await signUp();
    const res = await request(app)
      .post("/api/assessment/start")
      .set(auth(token))
      .send({ skill_id: "python" });

    expect(res.status).toBe(200);
    expect(res.body.assessment_id).toBeGreaterThan(0);
    expect(res.body.questions.length).toBeGreaterThan(0);
    for (const q of res.body.questions) {
      expect(q.correct_index).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    }
  });

  it("scores a submitted assessment and updates mastery", async () => {
    const { token, learnerId } = await signUp();
    const start = await request(app)
      .post("/api/assessment/start")
      .set(auth(token))
      .send({ skill_id: "python" });

    const answers = start.body.questions.map((q: { question_id: string }) => ({
      question_id: q.question_id,
      selected_index: 0,
    }));

    const submit = await request(app)
      .post("/api/assessment/submit")
      .set(auth(token))
      .send({ assessment_id: start.body.assessment_id, answers });

    expect(submit.status).toBe(200);
    expect(submit.body.new_mastery).toBeGreaterThanOrEqual(submit.body.previous_mastery);

    const dashboard = await request(app)
      .get(`/api/progress/dashboard/${learnerId}`)
      .set(auth(token));
    expect(dashboard.status).toBe(200);
  });

  it("returns 404 for an unknown assessment", async () => {
    const res = await request(app).get("/api/assessment/999999");
    expect(res.status).toBe(404);
  });

  it("rejects an unauthenticated assessment start", async () => {
    const res = await request(app)
      .post("/api/assessment/start")
      .send({ skill_id: "python" });
    expect(res.status).toBe(401);
  });
});

describe("progress", () => {
  it("returns a dashboard for an authenticated learner", async () => {
    const { token, learnerId } = await signUp();
    const res = await request(app)
      .get(`/api/progress/dashboard/${learnerId}`)
      .set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toBeTruthy();
  });

  it("records resource activity", async () => {
    const { token, learnerId } = await signUp();
    const res = await request(app)
      .post("/api/progress/activity")
      .set(auth(token))
      .send({ learner_id: learnerId, resource_id: "res_python_1", activity_type: "started" });

    expect([200, 201]).toContain(res.status);
  });
});

describe("adaptation", () => {
  it("recalculates a learner path", async () => {
    const { token, learnerId } = await signUp();
    const res = await request(app)
      .post("/api/adaptation/recalculate")
      .set(auth(token))
      .send({ learner_id: learnerId });

    expect(res.status).toBe(200);
    expect(res.body.learner_id).toBe(learnerId);
    expect(Array.isArray(res.body.cleared_skills)).toBe(true);
    expect(Array.isArray(res.body.skill_gaps)).toBe(true);
    expect(res.body.learning_path.total_skills).toBeGreaterThan(0);
  });
});

describe("profile", () => {
  it("updates the learner goal", async () => {
    const { token } = await signUp();
    const res = await request(app)
      .patch("/api/profile/me")
      .set(auth(token))
      .send({ target_career: "data_scientist", hours_per_week: 8 });

    expect(res.status).toBe(200);

    const me = await request(app).get("/api/auth/me").set(auth(token));
    expect(me.body.target_career).toBe("data_scientist");
    expect(me.body.hours_per_week).toBe(8);
  });
});
