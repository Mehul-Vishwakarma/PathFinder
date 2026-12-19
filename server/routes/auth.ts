import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { store, User } from "../store";
import { sendPasswordResetEmail } from "../mailer";
import {
  getFrontendBaseUrl,
  getPasswordResetTokenMinutes,
  isProduction,
} from "../config";

export const authRouter = Router();

authRouter.post("/register", (req: Request, res: Response) => {
  const { email, password, name, target_career, goal_description, experience_level, hours_per_week } = req.body;

  if (!email || !password) {
    res.status(400).json({ detail: "Email and password are required" });
    return;
  }

  const existing = store.userByEmail.get(email.toLowerCase());
  if (existing) {
    res.status(400).json({ detail: "Email already registered" });
    return;
  }

  const userId = store.nextUserId++;
  const user: User = {
    id: userId,
    email: email.toLowerCase(),
    password_hash: bcrypt.hashSync(password, 8),
    name: name || email.split("@")[0],
    target_career: target_career || "genai_engineer",
    goal_description: goal_description || null,
    experience_level: experience_level || "Beginner",
    hours_per_week: Number(hours_per_week) || 10,
  };

  store.users.set(userId, user);
  store.userByEmail.set(user.email, user);

  // Initialize initial default skills
  store.setSkillMastery(userId, "python", 50);

  const token = store.generateToken(user);
  res.json({
    access_token: token,
    token_type: "bearer",
    learner_id: userId,
  });
});

authRouter.post("/login", (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ detail: "Email and password are required" });
    return;
  }

  const user = store.userByEmail.get(email.toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ detail: "Invalid email or password" });
    return;
  }

  const token = store.generateToken(user);
  res.json({
    access_token: token,
    token_type: "bearer",
    learner_id: user.id,
  });
});

authRouter.get("/me", (req: Request, res: Response) => {
  const user = store.getUserFromToken(req.headers.authorization);
  if (!user) {
    res.status(401).json({ detail: "Not authenticated" });
    return;
  }

  res.json({
    learner_id: user.id,
    email: user.email,
    name: user.name,
    goal: user.goal_description || `Master ${user.target_career}`,
    experience_level: user.experience_level,
    hours_per_week: user.hours_per_week,
    target_career: user.target_career,
  });
});

authRouter.post("/forgot-password", async (req: Request, res: Response) => {
  const { email } = req.body;

  // Uniform anti-enumeration contract: the response is identical whether or
  // not an account exists for the address.
  const response: Record<string, unknown> = {
    message: "If an account matching this email exists, a password reset link has been issued.",
  };

  if (!email || !store.userByEmail.has(email.toLowerCase())) {
    res.json(response);
    return;
  }

  const rawToken = `reset_${Math.random().toString(36).substring(2)}_${Date.now()}`;
  const expiresAt = Date.now() + getPasswordResetTokenMinutes() * 60_000;

  store.resetTokens.set(rawToken, {
    token: rawToken,
    email: email.toLowerCase(),
    expires_at: expiresAt,
  });

  const frontendBaseUrl = getFrontendBaseUrl();
  const resetUrl = frontendBaseUrl
    ? `${frontendBaseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`
    : `/reset-password?token=${encodeURIComponent(rawToken)}`;

  try {
    const delivered = await sendPasswordResetEmail(email.toLowerCase(), resetUrl);
    if (!delivered && !isProduction()) {
      // Development only: SMTP is not configured, so surface the link so the
      // flow is testable locally. Never logged, and never exposed in prod.
      response.reset_url = resetUrl;
    }
  } catch (err) {
    console.error("[auth] Failed to send password reset email:", err);
  }

  res.json(response);
});

authRouter.get("/reset-password", (req: Request, res: Response) => {
  const tokenStr = req.query.token as string;
  const tokenData = store.resetTokens.get(tokenStr);

  if (!tokenData || tokenData.expires_at < Date.now()) {
    res.status(400).json({ detail: "Reset token is invalid or has expired." });
    return;
  }

  res.json({ message: "Reset token is valid." });
});

authRouter.post("/reset-password", (req: Request, res: Response) => {
  const { token, new_password } = req.body;
  const tokenData = store.resetTokens.get(token);

  if (!tokenData || tokenData.expires_at < Date.now()) {
    res.status(400).json({ detail: "Reset token is invalid or has expired." });
    return;
  }

  const user = store.userByEmail.get(tokenData.email);
  if (user) {
    user.password_hash = bcrypt.hashSync(new_password, 8);
  }

  store.resetTokens.delete(token);
  res.json({ message: "Password updated successfully." });
});
