import { Link } from "react-router-dom";
import { Compass, Lock, Check } from "lucide-react";

const tracks = [
  { id: "genai_engineer", title: "GenAI Engineer", desc: "LLMs, RAG, vector stores, agents, function calling, prompt engineering", duration: "12 weeks" },
  { id: "ai_engineer", title: "AI Engineer", desc: "ML pipelines, neural networks, deep learning, FastAPI", duration: "10 weeks" },
  { id: "ml_engineer", title: "ML Engineer", desc: "Feature engineering, scikit-learn, PyTorch, evaluation, MLOps", duration: "14 weeks" },
  { id: "data_scientist", title: "Data Scientist", desc: "SQL, pandas, NumPy, statistics, predictive modelling", duration: "10 weeks" },
  { id: "backend_developer", title: "Backend Developer", desc: "REST APIs, system design, databases, authentication, Docker", duration: "8 weeks" },
];

const faqs = [
  {
    q: "What is PathFinder?",
    a: "PathFinder is a free learning path recommender. It compares your current skills against the requirements of a target career, resolves prerequisite orderings, and generates a phased, adaptive roadmap with assessments and a Gemini-powered AI tutor.",
  },
  {
    q: "How does PathFinder build my learning path?",
    a: "You choose a career goal and weekly study hours. PathFinder computes your skill gap against that career's benchmarks, orders skills using a prerequisite DAG, builds a phased roadmap with milestones, then recalculates it whenever an assessment or progress update changes your mastery.",
  },
  {
    q: "Is PathFinder free to use?",
    a: "Yes, PathFinder is completely free. Create a profile to save your roadmap, track mastery over time, and access assessments and the contextual AI tutor.",
  },
  {
    q: "Which career tracks does PathFinder support?",
    a: "PathFinder supports five tracks: GenAI Engineer, AI Engineer, ML Engineer, Data Scientist, and Backend Developer. Each track defines required skill benchmarks, prerequisite edges, and curated project resources so every roadmap stays dependency-aware.",
  },
  {
    q: "Does PathFinder use AI to make decisions?",
    a: "No. Core decisions — skill gaps, prerequisite ordering, readiness, scoring, and adaptation — are deterministic engine logic that is fully testable and reproducible. Gemini only explains results and answers questions using that deterministic backend context.",
  },
  {
    q: "Who is PathFinder built for?",
    a: "PathFinder is built for developers and career switchers who already have some foundation and need an honest, dependency-aware plan — not another generic course list. You bring your goal and weekly time budget; PathFinder structures everything else.",
  },
];

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

function MasteryBar({ label, value, done }: { label: string; value?: number; done?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-4 shrink-0">
        {done ? (
          <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
        ) : (
          <span className="block w-1.5 h-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        )}
      </div>
      <span className="text-xs text-slate-300 w-32 shrink-0 truncate">{label}</span>
      <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
        <div className="h-full bg-amber-500/80" style={{ width: `${value ?? 0}%` }} />
      </div>
      <span className="font-mono text-[10px] text-slate-500 w-8 text-right tabular-nums">{value}%</span>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500/30">
      <header className="h-16 border-b border-slate-800 bg-slate-950 sticky top-0 z-50 px-6 flex items-center justify-between gap-8">
        <Link to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white shrink-0">
          <span className="w-8 h-8 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </span>
          <span>PathFinder</span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-[13px] text-slate-400" aria-label="Sections">
          <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
          <a href="#tracks" className="hover:text-white transition-colors">Tracks</a>
          <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/login"
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            Open the app
          </Link>
        </div>
      </header>

      <section className="px-6 pt-16 pb-20 border-b border-slate-800">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-[13px] text-slate-500">
              <span className="inline-block w-1.5 h-1.5 bg-amber-500 align-middle mr-2" aria-hidden="true" />
              Career route planner — five tracks
            </p>

            <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight leading-[1.1] max-w-xl">
              Map the distance between your skills and the job you want.
            </h1>

            <p className="text-base sm:text-lg text-slate-400 max-w-xl leading-relaxed">
              Pick a target role and the hours you can study. PathFinder measures your real skill gaps,
              orders the prerequisites, and lays out a phased roadmap that recalculates as your mastery changes.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <Link
                to="/login"
                className="px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-md text-sm transition-colors text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                Build my roadmap
              </Link>
              <a
                href="#tracks"
                className="px-5 py-3 border border-slate-800 hover:border-slate-600 text-slate-200 font-medium rounded-md text-sm transition-colors text-center"
              >
                Compare the five tracks
              </a>
            </div>

            <p className="text-xs text-slate-500 pt-1">
              Just looking? The <Link to="/login" className="text-amber-400 hover:text-amber-300 underline underline-offset-2">demo account</Link> opens
              a populated dashboard without signing up.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="border border-slate-800 rounded-lg bg-slate-900/60">
              <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  Roadmap / GenAI Engineer
                </span>
                <span className="font-mono text-[10px] text-slate-500">10h week</span>
              </div>

              <div className="px-5 py-4 space-y-4">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold text-white">Phase 1 — Foundations</h2>
                  <span className="font-mono text-[10px] text-amber-400">in progress</span>
                </div>
                <div className="space-y-2.5">
                  <MasteryBar label="Python core" value={62} />
                  <MasteryBar label="LLM fundamentals" value={48} />
                  <MasteryBar label="Machine learning" value={30} />
                </div>

                <div className="pt-4 border-t border-slate-800 space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-sm font-medium text-slate-300">Phase 2 — Retrieval</h3>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500">
                      <Lock className="w-3 h-3" aria-hidden="true" /> locked
                    </span>
                  </div>
                  <div className="space-y-2.5 opacity-50">
                    <MasteryBar label="RAG pipelines" value={0} />
                    <MasteryBar label="Vector search" value={0} />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800">
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Unlocks when Python core reaches 70%. Prerequisite order is resolved by the engine, not a model.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 py-10 border-b border-slate-800">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          {[
            {
              label: "Skill gap graph",
              title: "Deterministic gap analysis",
              desc: "Your proficiency is compared against career benchmarks, with hard and soft prerequisites resolved before any recommendation.",
            },
            {
              label: "Adaptive order",
              title: "Roadmap that reorders itself",
              desc: "Completing a resource, passing an assessment, or changing study hours recalculates phases and next actions.",
            },
            {
              label: "Context-bound tutor",
              title: "Tutor that knows your syllabus",
              desc: "Gemini explains concepts inside your current phase and mastery level, using backend context rather than guessing.",
            },
          ].map((f) => (
            <div key={f.title} className="py-6 md:py-2 md:px-8 first:md:pl-0 last:md:pr-0 space-y-2">
              <p className="text-xs text-slate-500">{f.label}</p>
              <h2 className="text-base font-semibold text-white">{f.title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="px-6 py-16 border-b border-slate-800">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-[13px] text-slate-500">Process</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Four steps, then the loop takes over.
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Setting a goal is a one-time action. Everything after it is recalculated from your actual progress.
            </p>
          </div>

          <ol className="lg:col-span-8 border-l border-slate-800 ml-1">
            {[
              { title: "Set target and hours", desc: "Choose the role you are aiming for and a realistic weekly study budget." },
              { title: "Measure the gap", desc: "Baseline assessments and manual mastery entries establish where you actually stand." },
              { title: "Work the phases in order", desc: "Prerequisites come first; advanced topics unlock only when their dependencies are met." },
              { title: "Assess and re-plan", desc: "Each assessment updates mastery, which can reorder, shorten, or extend the roadmap." },
            ].map((s, i) => (
              <li key={s.title} className="relative pl-8 pb-8 last:pb-0">
                <span
                  className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-slate-950 border-2 border-amber-500"
                  aria-hidden="true"
                />
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="text-base font-semibold text-white">{s.title}</h3>
                </div>
                <p className="text-sm text-slate-400 leading-relaxed mt-1 ml-8">{s.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="tracks" className="px-6 py-16 border-b border-slate-800">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-[13px] text-slate-500">Tracks</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Five routes, one engine.</h2>
              <p className="text-sm text-slate-400 max-w-xl leading-relaxed">
                Each track carries its own benchmarks, prerequisite graph, and curated resources. Durations assume 10 hours per week.
              </p>
            </div>
            <p className="text-xs text-slate-500 shrink-0">
              Estimated duration
            </p>
          </div>

          <ul className="border-t border-slate-800">
            {tracks.map((t) => (
              <li
                key={t.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline py-5 border-b border-slate-800 hover:bg-slate-900/40 px-2 -mx-2 transition-colors"
              >
                <h3 className="sm:col-span-3 text-base font-semibold text-white">{t.title}</h3>
                <p className="sm:col-span-7 text-sm text-slate-400 leading-relaxed">{t.desc}</p>
                <span className="sm:col-span-2 font-mono text-[11px] text-slate-500 sm:text-right tabular-nums">
                  {t.duration}
                </span>
              </li>
            ))}
          </ul>

          <Link
            to="/login"
            className="inline-block px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-md text-sm transition-colors"
          >
            Pick a track and start
          </Link>
        </div>
      </section>

      <section id="faq" className="px-6 py-16 border-b border-slate-800">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }}
        />
        <div className="max-w-3xl mx-auto">
          <div className="space-y-2 mb-8">
            <p className="text-[13px] text-slate-500">FAQ</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Questions worth asking</h2>
          </div>

          <div className="border-t border-slate-800">
            {faqs.map((f) => (
              <details key={f.q} className="group border-b border-slate-800">
                <summary className="flex items-center justify-between gap-4 py-4 cursor-pointer list-none text-sm font-medium text-slate-100 hover:text-white">
                  <span>{f.q}</span>
                  <span className="font-mono text-slate-500 group-open:hidden shrink-0" aria-hidden="true">+</span>
                  <span className="font-mono text-slate-500 hidden group-open:inline shrink-0" aria-hidden="true">−</span>
                </summary>
                <p className="pb-4 pr-8 text-sm text-slate-400 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-auto py-8 px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span className="font-semibold text-slate-300">PathFinder</span>
            <span className="text-slate-700">—</span>
            <span>adaptive learning roadmaps</span>
          </div>
          <div>© 2026 PathFinder</div>
        </div>
      </footer>
    </div>
  );
}
