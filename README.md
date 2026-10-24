# PathFinder — AI-Powered Personalized Learning Path Recommender

PathFinder analyzes your career goal, current skills, and skill gaps to build a prerequisite-aware learning path that adapts as your mastery grows.

## Features

- **Skill-Gap Analysis:** Automatically calculates current vs. required mastery for various target careers (GenAI Engineer, AI Engineer, ML Engineer, Data Scientist, Backend Developer).
- **Prerequisite-Aware Roadmaps:** Generates multi-phase learning paths respecting hard and soft skill prerequisites.
- **Interactive Assessments:** Test your knowledge on individual skills with instant feedback, scoring, and automated path adaptation.
- **AI Tutor:** Instant contextual explanations and tutoring powered by Google Gemini AI (`gemini-2.5-flash`).
- **One-Click Demo Mode:** Instant interactive access with pre-configured learner personas.
- **Progress & Mastery Dashboard:** Track resources, milestones, certificates, and learning streaks.

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Motion, Lucide Icons.
- **Backend:** Node.js Express server, JWT Authentication, In-Memory State Store, Google Gemini API integration.
- **Deployment:** Single port full-stack setup running on Port 3000.

## Development

```bash
# Start the dev server (Express + Vite React SPA)
npm run dev

# Build for production
npm run build
```
