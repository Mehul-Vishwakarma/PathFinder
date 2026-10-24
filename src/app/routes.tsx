import type { ComponentType } from "react";
import Dashboard from "../pages/Dashboard";
import Roadmap from "../pages/Roadmap";
import Skills from "../pages/Skills";
import Assessment from "../pages/Assessment";
import Tutor from "../pages/Tutor";
import SetGoal from "../pages/SetGoal";

export interface AppRoute {
  path: string;
  component: ComponentType;
  label: string;
}

export const appRoutes: AppRoute[] = [
  { path: "/dashboard", component: Dashboard, label: "Dashboard" },
  { path: "/roadmap", component: Roadmap, label: "Roadmap" },
  { path: "/skills", component: Skills, label: "Skills" },
  { path: "/assessment", component: Assessment, label: "Assessment" },
  { path: "/tutor", component: Tutor, label: "AI Tutor" },
  { path: "/set-goal", component: SetGoal, label: "Set Goal" },
];
