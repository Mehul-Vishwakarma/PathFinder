import { describe, it, expect } from "vitest";

import { generatePathData } from "../server/pathGenerator";

describe("pathGenerator", () => {
  it("omits skills the learner has already mastered", () => {
    const result = generatePathData({ python: 100 }, "genai_engineer", 10);
    const python = result.skill_gaps.find((g) => g.skill_id === "python");
    expect(python).toBeUndefined();
  });

  it("computes gap as required minus current mastery", () => {
    const result = generatePathData({ python: 30 }, "genai_engineer", 10);
    const python = result.skill_gaps.find((g) => g.skill_id === "python");
    expect(python).toBeDefined();
    expect(python!.gap).toBe(python!.required_mastery - 30);
  });

  it("sorts skill gaps by descending priority score", () => {
    const result = generatePathData({}, "genai_engineer", 10);
    const scores = result.skill_gaps.map((g) => g.priority_score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it("puts ready skills ahead of blocked ones", () => {
    const result = generatePathData({}, "genai_engineer", 10);
    const firstBlocked = result.recommendations.findIndex((r) => r.readiness === "blocked");
    const lastReady = result.recommendations.map((r) => r.readiness).lastIndexOf("ready");
    if (firstBlocked !== -1 && lastReady !== -1) {
      expect(lastReady).toBeLessThan(firstBlocked);
    }
  });

  it("always produces three roadmap phases with a milestone each", () => {
    const result = generatePathData({ python: 20 }, "genai_engineer", 10);
    expect(result.roadmap.phases).toHaveLength(3);
    for (const phase of result.roadmap.phases) {
      expect(phase.milestone.id).toBeTruthy();
      expect(phase.estimated_hours).toBeGreaterThan(0);
    }
  });

  it("estimates more weeks at a lower weekly hour budget", () => {
    const fast = generatePathData({ python: 20 }, "genai_engineer", 40);
    const slow = generatePathData({ python: 20 }, "genai_engineer", 5);
    expect(slow.roadmap.estimated_weeks!).toBeGreaterThan(fast.roadmap.estimated_weeks!);
  });

  it("falls back to a default skill set for an unknown career", () => {
    const result = generatePathData({}, "not_a_real_career", 10);
    expect(result.skill_gaps.length).toBeGreaterThan(0);
    expect(result.roadmap.title).toContain("Learning Roadmap");
  });

  it("attaches at least one resource to every path step", () => {
    const result = generatePathData({ python: 20 }, "genai_engineer", 10);
    for (const step of result.learning_path.learning_path) {
      expect(step.resources.length).toBeGreaterThan(0);
    }
  });
});
