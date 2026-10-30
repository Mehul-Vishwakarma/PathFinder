import { Link } from "react-router-dom";
import { useEffect, useState, useRef, useCallback } from "react";
import { Compass, Lock, Check, ArrowUp } from "lucide-react";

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
          <Check className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
        ) : (
          <span className="block w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
        )}
      </div>
      <span className="text-[10px] text-[var(--text-muted)] w-32 shrink-0 truncate">{label}</span>
      <div className="flex-1 h-1 bg-[var(--bg-card-hover)] rounded-full overflow-hidden">
        <div className="h-full bg-[var(--accent-gold)]/80" style={{ width: `${value ?? 0}%` }} />
      </div>
      <span className="font-mono text-[10px] text-[var(--text-muted)] w-8 text-right tabular-nums">{value}%</span>
    </div>
  );
}

function SectionObserver({ id, onEnter }: { id: string; onEnter: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) onEnter();
        });
      },
      { threshold: 0.15, rootMargin: "-20% 0% -60% 0%" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [onEnter]);
  return <div ref={ref} aria-hidden="true" />;
}

export default function Landing() {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 200);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const markActive = useCallback((id: string | null) => {
    setActiveSection(id);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-main)] flex flex-col font-sans selection:bg-[var(--accent-gold)]/30">
      <SectionObserver id="hero" onEnter={() => markActive(null)} />
      <header className="h-16 border-b border-[var(--border-color)] bg-[var(--bg-primary)] sticky top-0 z-50 px-6 flex items-center justify-between gap-8">
        <Link to="/" className="flex items-center gap-3 text-xl font-bold tracking-tight text-[var(--text-main)] shrink-0">
          <span className="w-10 h-10 rounded-md bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 flex items-center justify-center text-[var(--accent-gold)]">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </span>
          <span>PathFinder</span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-[13px] text-[var(--text-muted)]" aria-label="Sections">
          <a
            href="#how-it-works"
            className={`hover:text-[var(--text-main)] transition-colors ${activeSection === "how-it-works" ? "text-[var(--text-main)]" : ""}`}
          >
            How it works
          </a>
          <a
            href="#tracks"
            className={`hover:text-[var(--text-main)] transition-colors ${activeSection === "tracks" ? "text-[var(--text-main)]" : ""}`}
          >
            Tracks
          </a>
          <a
            href="#faq"
            className={`hover:text-[var(--text-main)] transition-colors ${activeSection === "faq" ? "text-[var(--text-main)]" : ""}`}
          >
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/login"
            className="px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)]"
          >
            Open the app
          </Link>
        </div>
      </header>

      <section className="px-6 pt-16 pb-20 border-b border-[var(--border-color)]">
        <div className="max-w-6xl mx-auto">
          <div className="relative pl-8">
            <span className="absolute -left-2 top-[3px] w-2 h-2 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
            <span className="absolute -left-1 top-0 bottom-0 w-px bg-[var(--accent-gold)]/30" aria-hidden="true" />
            <p className="text-[13px] text-[var(--text-muted)]">
              <span className="inline-block w-1.5 h-1.5 bg-[var(--accent-gold)] align-middle mr-2" aria-hidden="true" />
              Career route planner — five tracks
            </p>
          </div>

          <h1 className="mt-6 text-4xl sm:text-5xl font-bold text-[var(--text-main)] tracking-tight leading-[1.1] max-w-xl">
            Map the distance between your skills and the job you want.
          </h1>

          <p className="mt-6 text-base sm:text-lg text-[var(--text-muted)] max-w-xl leading-relaxed">
            Pick a target role and the hours you can study. PathFinder measures your real skill gaps,
            orders the prerequisites, and lays out a phased roadmap that recalculates as your mastery changes.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              to="/login"
              className="px-5 py-3 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] text-[var(--text-main)] font-semibold rounded-md text-sm transition-colors text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)]"
            >
              Build my roadmap
            </Link>
          </div>

          <p className="text-xs text-[var(--text-muted)] mt-4 pt-1">
            Just looking? The <Link to="/login" className="text-[var(--accent-gold)] hover:text-[var(--accent-gold)] underline underline-offset-2">demo account</Link> opens
            a populated dashboard without signing up.
          </p>
        </div>
      </section>

      <section className="px-6 py-10 border-b border-[var(--border-color)]">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--border-color)]">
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
              <p className="text-xs text-[var(--text-muted)]">{f.label}</p>
              <h2 className="text-base font-semibold text-[var(--text-main)]">{f.title}</h2>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="px-6 py-16 border-b border-[var(--border-color)]">
        <SectionObserver id="how-it-works" onEnter={() => markActive("how-it-works")} />
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-[13px] text-[var(--text-muted)]">Process</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight">
              Four steps, then the loop takes over.
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Setting a goal is a one-time action. Everything after it is recalculated from your actual progress.
            </p>
          </div>

          <ol className="lg:col-span-8 border-l border-[var(--border-color)] ml-1 relative">
            <span className="absolute -left-[3px] top-0 bottom-0 w-px bg-[var(--border-color)]" aria-hidden="true" />
            {[
              { title: "Set target and hours", desc: "Choose the role you are aiming for and a realistic weekly study budget." },
              { title: "Measure the gap", desc: "Baseline assessments and manual mastery entries establish where you actually stand." },
              { title: "Work the phases in order", desc: "Prerequisites come first; advanced topics unlock only when their dependencies are met." },
              { title: "Assess and re-plan", desc: "Each assessment updates mastery, which can reorder, shorten, or extend the roadmap." },
            ].map((s, i) => {
              const isLast = i === 3;
              return (
                <li key={s.title} className="relative pl-8 pb-8 last:pb-0">
                  <span
                    className={`absolute -left-[6px] top-2 w-3 h-3 rounded-full border-2 border-[var(--accent-gold)] bg-[var(--bg-primary)] z-10 ${isLast ? 'bg-[var(--accent-gold)] border-[var(--accent-gold)]' : ''}`}
                    aria-hidden="true"
                  />
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="text-base font-semibold text-[var(--text-main)]">{s.title}</h3>
                  </div>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed mt-1 ml-8">{s.desc}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section id="roadmap-preview" className="px-6 py-16 border-b border-[var(--border-color)]">
        <SectionObserver id="roadmap-preview" onEnter={() => markActive("roadmap-preview")} />
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="relative pl-8 space-y-2">
            <span className="absolute -left-2 top-[3px] w-2 h-2 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
            <span className="absolute -left-1 top-0 bottom-0 w-px bg-[var(--accent-gold)]/30" aria-hidden="true" />
            <p className="text-[13px] text-[var(--text-muted)]">Your roadmap, previewed</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight">
              See the path before you start.
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Prerequisite-aware phases unlock as you demonstrate mastery — the engine orders what comes first, so you never hit a blocked skill unprepared.
            </p>
          </div>

          <div className="border border-[var(--border-color)] rounded-lg bg-[var(--bg-card)]/60">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)]">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Roadmap / GenAI Engineer
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">10h week</span>
            </div>

            <div className="px-5 py-4 space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-main)]">Phase 1 — Foundations</h2>
                <span className="font-mono text-[10px] text-[var(--accent-gold)]">in progress</span>
              </div>
              <div className="space-y-2.5">
                <MasteryBar label="Python core" value={62} />
                <MasteryBar label="LLM fundamentals" value={48} />
                <MasteryBar label="Machine learning" value={30} />
              </div>

              <div className="pt-4 border-t border-[var(--border-color)] space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-medium text-[var(--text-muted)]">Phase 2 — Retrieval</h3>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                    <Lock className="w-3 h-3" aria-hidden="true" /> locked
                  </span>
                </div>
                <div className="space-y-2.5 opacity-50">
                  <MasteryBar label="RAG pipelines" value={0} />
                  <MasteryBar label="Vector search" value={0} />
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-color)]">
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Unlocks when Python core reaches 70%. Prerequisite order is resolved by the engine, not a model.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="tracks" className="px-6 py-16 border-b border-[var(--border-color)]">
        <SectionObserver id="tracks" onEnter={() => markActive("tracks")} />
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="relative pl-8 space-y-2">
              <span className="absolute -left-2 top-[3px] w-2 h-2 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
              <span className="absolute -left-1 top-0 bottom-0 w-px bg-[var(--accent-gold)]/30" aria-hidden="true" />
              <p className="text-[13px] text-[var(--text-muted)]">Tracks</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight">Five routes, one engine.</h2>
              <p className="text-sm text-[var(--text-muted)] max-w-xl leading-relaxed">
                Each track carries its own benchmarks, prerequisite graph, and curated resources. Durations assume 10 hours per week.
              </p>
            </div>
            <p className="text-xs text-[var(--text-muted)] shrink-0">Estimated duration</p>
          </div>

          <ul className="border-t border-[var(--border-color)]">
            {tracks.map((t) => (
              <li
                key={t.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline py-5 border-b border-[var(--border-color)] hover:bg-[var(--bg-card)]/40 px-2 -mx-2 transition-colors"
              >
                <h3 className="sm:col-span-3 text-base font-semibold text-[var(--text-main)]">{t.title}</h3>
                <p className="sm:col-span-7 text-sm text-[var(--text-muted)] leading-relaxed">{t.desc}</p>
                <span className="sm:col-span-2 font-mono text-[11px] text-[var(--text-muted)] sm:text-right tabular-nums">
                  {t.duration}
                </span>
              </li>
            ))}
          </ul>

          <Link
            to="/login"
            className="inline-block px-5 py-3 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] text-[var(--text-main)] font-semibold rounded-md text-sm transition-colors"
          >
            Pick a track and start
          </Link>
        </div>
      </section>

      <section id="faq" className="px-6 py-16 border-b border-[var(--border-color)]">
        <SectionObserver id="faq" onEnter={() => markActive("faq")} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }}
        />
        <div className="max-w-3xl mx-auto">
          <div className="space-y-2 mb-8">
            <p className="text-[13px] text-[var(--text-muted)]">FAQ</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight">Questions worth asking</h2>
          </div>

          <div className="border-t border-[var(--border-color)]">
            {faqs.map((f) => (
              <details key={f.q} className="group border-b border-[var(--border-color)]">
                <summary className="flex items-center justify-between gap-4 py-4 cursor-pointer list-none text-sm font-medium text-[var(--text-main)] hover:text-[var(--text-main)]">
                  <span>{f.q}</span>
                  <span className="font-mono text-[var(--text-muted)] group-open:hidden shrink-0" aria-hidden="true">+</span>
                  <span className="font-mono text-[var(--text-muted)] hidden group-open:inline shrink-0" aria-hidden="true">−</span>
                </summary>
                <p className="pb-4 pr-8 text-sm text-[var(--text-muted)] leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-auto py-8 px-6 text-xs text-[var(--text-muted)]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--accent-gold)]" aria-hidden="true" />
            <span className="font-semibold text-[var(--text-main)]">PathFinder</span>
            <span className="text-[var(--text-muted)]">—</span>
            <span>adaptive learning roadmaps</span>
          </div>
          <div>© 2026 PathFinder</div>
        </div>
      </footer>

      <button
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={`fixed bottom-6 right-6 z-40 px-4 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] text-[var(--text-main)] font-semibold text-xs rounded-md shadow-lg transition-all ${scrolled ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-10 pointer-events-none"}`}
        aria-label="Back to top"
      >
        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
