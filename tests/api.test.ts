import { describe, it, expect } from "vitest";
import request from "supertest";

import { createApiApp } from "../server/app";
import { store } from "../server/store";

const app = createApiApp();

describe("health", () => {
  it("reports healthy", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "healthy" });
  });
});

describe("auth", () => {
  const email = `test-${Date.now()}@example.com`;

  it("rejects registration without email or password", async () => {
    const res = await request(app).post("/api/auth/register").send({});
    expect(res.status).toBe(400);
  });

  it("registers, logs in, and resolves the current user", async () => {
    const register = await request(app)
      .post("/api/auth/register")
      .send({ email, password: "correct-horse", name: "Test User" });
    expect(register.status).toBe(200);
    expect(register.body.access_token).toBeTruthy();

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "correct-horse" });
    expect(login.status).toBe(200);

    const token = login.body.access_token as string;
    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(email);
    expect(me.body.learner_id).toBe(register.body.learner_id);
  });

  it("rejects a wrong password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "wrong-password" });
    expect(res.status).toBe(401);
  });

  it("rejects an invalid bearer token", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer not-a-token");
    expect(res.status).toBe(401);
  });

  it("does not leak account existence on forgot-password", async () => {
    const known = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email });
    const unknown = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "nobody-here@example.com" });

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);
  });
});

describe("path generation", () => {
  it("returns gaps, a path, and a roadmap for a target career", async () => {
    const res = await request(app)
      .post("/api/path/generate")
      .send({
        learner_id: store.users.get(101)?.id ?? 101,
        target_career: "genai_engineer",
        current_skills: { python: 40 },
      });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.skill_gaps)).toBe(true);
    expect(res.body.learning_path.learning_path.length).toBeGreaterThan(0);
    expect(res.body.roadmap.phases.length).toBe(3);
  });

  it("marks skills with unmet prerequisites as blocked", async () => {
    const res = await request(app)
      .post("/api/path/generate")
      .send({
        learner_id: store.users.get(101)?.id ?? 101,
        target_career: "genai_engineer",
        current_skills: {},
      });

    expect(res.status).toBe(200);
    const blocked = res.body.recommendations.filter(
      (r: { readiness: string }) => r.readiness === "blocked"
    );
    expect(blocked.length).toBeGreaterThan(0);
  });
});

describe("unknown API routes", () => {
  it("returns JSON 404 rather than the SPA fallback", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.detail).toBe("API endpoint not found");
  });
});
