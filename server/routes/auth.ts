import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { store, User } from "../store";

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

authRouter.post("/forgot-password", (req: Request, res: Response) => {
  const { email } = req.body;
  let devToken: string | undefined;

  if (email) {
    const rawToken = `reset_${Math.random().toString(36).substring(2)}_${Date.now()}`;
    store.resetTokens.set(rawToken, {
      token: rawToken,
      email: email.toLowerCase(),
      expires_at: Date.now() + 3600000,
    });
    devToken = rawToken;
  }

  const isDev = process.env.NODE_ENV !== "production";

  res.json({
    message: "If an account matching this email exists, a password reset link has been issued.",
    ...(isDev && devToken ? { dev_reset_token: devToken } : {}),
  });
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
