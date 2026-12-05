import { describe, it, expect } from "vitest";
import request from "supertest";

import { createApiApp } from "../server/app";

const app = createApiApp();

const valid = {
  name: "Recruiter Person",
  email: "recruiter@example.com",
  company: "Acme Labs",
  role: "Backend engineer",
  message: "We are hiring a backend engineer for an AI product team. Are you open to a chat?",
};

describe("contact form", () => {
  it("rejects a submission missing required fields", async () => {
    const res = await request(app).post("/api/contact").send({ name: "Only a name" });
    expect(res.status).toBe(400);
    expect(res.body.detail).toContain("required");
  });

  it("rejects an invalid email address", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({ ...valid, email: "not-an-email" });
    expect(res.status).toBe(400);
    expect(res.body.detail).toContain("valid email");
  });

  it("rejects a message that is too short", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({ ...valid, message: "hi" });
    expect(res.status).toBe(400);
    expect(res.body.detail).toContain("at least 20");
  });

  it("accepts a valid submission when SMTP is unconfigured (dev)", async () => {
    const res = await request(app).post("/api/contact").send(valid);
    expect(res.status).toBe(200);
    expect(res.body.message).toBeTruthy();
    expect(res.body.delivered).toBe(false);
  });

  it("silently accepts honeypot submissions without counting them", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({ ...valid, website: "https://spam.example" });
    expect(res.status).toBe(200);
    expect(res.body.delivered).toBe(true);
  });
});
