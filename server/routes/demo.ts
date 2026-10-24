import { Router, Request, Response } from "express";
import { store } from "../store";

export const demoRouter = Router();

demoRouter.post("/session", (_req: Request, res: Response) => {
  const { user, token } = store.createDemoSession();

  res.json({
    access_token: token,
    token_type: "bearer",
    learner_id: user.id,
  });
});

demoRouter.get("/state", (req: Request, res: Response) => {
  const user = store.getUserFromToken(req.headers.authorization);
  if (!user) {
    res.status(401).json({ detail: "Not authenticated" });
    return;
  }

  res.json({
    learner_id: user.id,
    is_demo: !!user.is_demo,
  });
});
