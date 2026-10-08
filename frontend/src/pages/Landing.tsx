import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { Reveal } from "../components/common/Reveal";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CircleDashed,
  GitBranch,
  LayoutDashboard,
  Lock,
  RefreshCw,
  Route,
  Sparkles,
  Target,
} from "lucide-react";
import { useLearner } from "../app/LearnerContext";

/**
 * Public landing page at `/`.
 *
 * Concise product introduction (≈30 second read) using the existing PF design
 * system tokens. Shows real product capabilities only: goal → skill gap →
 * prerequisite-aware path → assessment → mastery → adaptation.
 */

const FLOW_STEPS = [
  { label: "Your goal", icon: Target },
  { label: "Your current skills", icon: LayoutDashboard },
  { label: "Skill gap analysis", icon: BarChart3 },
  { label: "Prerequisite-aware path", icon: GitBranch },
  { label: "Learn + practice", icon: CircleDashed },
  { label: "Assessment", icon: CheckCircle2 },
  { label: "Mastery update", icon: RefreshCw },
  { label: "Adaptive learning path", icon: Route },
] as const;

const DIFFERENTIATORS = [
  {
    title: "Personalized",
    body: "The path is built from your target career and your current state — not a generic course list.",
  },
  {
    title: "Skill-gap driven",
    body: "PathFinder measures what you are missing against the mastery each career actually requires.",
  },
  {
    title: "Prerequisite-aware",
    body: "Skills have dependencies. What you can learn next is gated by what you already know.",
  },
  {
    title: "Mastery-based",
    body: "Assessments update your mastery — progress is measured, not self-declared.",
  },
  {
    title: "Adaptive",
    body: "As mastery improves, your learning path recalculates around what is left to close.",
  },
  {
    title: "Explainable",
    body: "Every recommendation shows the gaps and prerequisites behind it — no black-box rankings.",
  },
] as const;

const HOW_IT_WORKS = [
  { step: "01", title: "Set your career goal", body: "Pick a target role and how many hours per week you can invest." },
  { step: "02", title: "Tell PathFinder what you already know", body: "Your current skills become the baseline for gap analysis." },
  { step: "03", title: "Get a prerequisite-aware learning path", body: "Phased steps with curated resources, ordered by dependencies and priority." },
  { step: "04", title: "Assess, improve, and let your path adapt", body: "Quizzes update mastery; the path recalculates as you grow." },
] as const;

export default function Landing() {
  const { isAuthenticated, isDemoMode } = useLearner();
  const [menuOpen, setMenuOpen] = useState(false);

  // Ensure any in-page anchor jump lands below the fixed navbar on small screens.
  useEffect(() => {
    if (window.location.hash) {
      const el = document.querySelector(window.location.hash);
      el?.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  const dashboardCta = isAuthenticated ? (
    <Link to="/dashboard" className="landing-cta landing-cta--primary">
      Open Dashboard <ArrowRight size={16} aria-hidden />
    </Link>
  ) : (
    <Link to="/demo" className="landing-cta landing-cta--primary">
      Try Interactive Demo <ArrowRight size={16} aria-hidden />
    </Link>
  );

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-nav__inner">
          <Link to="/" className="landing-nav__brand">
            PathFinder
          </Link>
          <nav
            className={`landing-nav__links${menuOpen ? " landing-nav__links--open" : ""}`}
            aria-label="Public navigation"
          >
            <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How It Works</a>
            <a href="#why-pathfinder" onClick={() => setMenuOpen(false)}>Why PathFinder</a>
            {isAuthenticated ? (
              <Link to="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</Link>
            ) : (
              <>
                <Link to="/demo" onClick={() => setMenuOpen(false)}>Try Demo</Link>
                <Link to="/login?mode=login" onClick={() => setMenuOpen(false)}>Sign In</Link>
              </>
            )}
            {!isAuthenticated && (
              <Link
                to="/login?mode=register"
                className="landing-cta landing-cta--small"
                onClick={() => setMenuOpen(false)}
              >
                Create Account
              </Link>
            )}
            {isDemoMode && (
              <span className="landing-demo-chip" aria-label="Demo mode active">DEMO</span>
            )}
          </nav>
          <button
            type="button"
            className="landing-nav__toggle"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span /><span /><span />
          </button>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="landing-hero">
          <div className="landing-container">
            {isAuthenticated ? (
              <p className="landing-eyebrow">Welcome back</p>
            ) : (
              <p className="landing-eyebrow">
                <Sparkles size={13} aria-hidden /> Personalized learning intelligence
              </p>
            )}
            <h1 className="landing-hero__title">
              Build the right skills.
              <br />
              In the right order. At the right time.
            </h1>
            <p className="landing-hero__sub">
              PathFinder analyzes your career goal, current skills, skill gaps, and
              prerequisite relationships to build a personalized learning path that
              adapts as your mastery improves.
            </p>
            <div className="landing-hero__ctas">
              {dashboardCta}
              {!isAuthenticated && (
                <>
                  <Link to="/login?mode=login" className="landing-cta landing-cta--secondary">
                    Sign In
                  </Link>
                  <Link to="/login?mode=register" className="landing-cta landing-cta--ghost">
                    Create Account
                  </Link>
                </>
              )}
            </div>
            <p className="landing-hero__note">
              No sign-up needed for the demo — you'll explore a pre-configured learner
              with real data.
            </p>
          </div>
        </section>

        {/* What PathFinder does — the product flow */}
        <section className="landing-section" aria-labelledby="flow-heading">
          <div className="landing-container">
            <Reveal>
              <h2 id="flow-heading" className="landing-section__title">What PathFinder does</h2>
              <p className="landing-section__sub">
                One continuous loop: your goal and skills in, an adaptive path out.
              </p>
            </Reveal>
            <ol className="landing-flow">
              {FLOW_STEPS.map(({ label, icon: Icon }, i) => (
                <Reveal as="li" key={label} className="landing-flow__step" delay={Math.min(i * 40, 200)}>
                  <div className="landing-flow__node">
                    <span className="landing-flow__icon" aria-hidden>
                      <Icon size={18} />
                    </span>
                    <span className="landing-flow__label">{label}</span>
                    <span className="landing-flow__num">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  {i < FLOW_STEPS.length - 1 && (
                    <span className="landing-flow__arrow" aria-hidden>↓</span>
                  )}
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Why PathFinder is different */}
        <section id="why-pathfinder" className="landing-section landing-section--tinted" aria-labelledby="why-heading">
          <div className="landing-container">
            <Reveal>
              <h2 id="why-heading" className="landing-section__title">Why PathFinder is different</h2>
              <p className="landing-section__sub">
                Not a course recommender — a learning system that knows where you stand.
              </p>
            </Reveal>
            <div className="landing-grid">
              {DIFFERENTIATORS.map((d, i) => (
                <Reveal as="article" key={d.title} className="landing-card" delay={Math.min(i * 50, 250)}>
                  <h3 className="landing-card__title">{d.title}</h3>
                  <p className="landing-card__body">{d.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* See the product */}
        <section className="landing-section" aria-labelledby="preview-heading">
          <div className="landing-container">
            <Reveal>
              <h2 id="preview-heading" className="landing-section__title">See PathFinder in action</h2>
              <p className="landing-section__sub">
                A representative view of the dashboard: skill gaps, a prerequisite-aware
                path, mastery progress, and the adaptive roadmap.
              </p>
            </Reveal>
            <Reveal delay={80}>
            <div className="landing-preview" role="img" aria-label="Illustrative preview of the PathFinder dashboard">
              <div className="landing-preview__bar">
                <span /><span /><span />
                <em>Dashboard — illustrative preview</em>
              </div>
              <div className="landing-preview__body">
                <div className="landing-preview__col">
                  <h4>Skill gaps</h4>
                  <div className="landing-preview__row">
                    <span>LLM fundamentals</span>
                    <div className="landing-preview__track"><i style={{ width: "45%" }} /></div>
                  </div>
                  <div className="landing-preview__row">
                    <span>Vector databases</span>
                    <div className="landing-preview__track"><i style={{ width: "20%" }} /></div>
                  </div>
                  <div className="landing-preview__row">
                    <span>Prompt engineering</span>
                    <div className="landing-preview__track"><i style={{ width: "55%" }} /></div>
                  </div>
                </div>
                <div className="landing-preview__col">
                  <h4>Learning path</h4>
                  <ol className="landing-preview__path">
                    <li className="landing-preview__done">✓ Python</li>
                    <li className="landing-preview__done">✓ Machine learning</li>
                    <li className="landing-preview__now">→ Prompt engineering</li>
                    <li className="landing-preview__blocked">🔒 RAG fundamentals</li>
                    <li className="landing-preview__blocked">🔒 AI agents</li>
                  </ol>
                </div>
                <div className="landing-preview__col">
                  <h4>Mastery</h4>
                  <div className="landing-preview__row">
                    <span>Python</span>
                    <div className="landing-preview__track"><i style={{ width: "75%" }} /></div>
                  </div>
                  <div className="landing-preview__row">
                    <span>SQL</span>
                    <div className="landing-preview__track"><i style={{ width: "70%" }} /></div>
                  </div>
                  <div className="landing-preview__row">
                    <span>Machine learning</span>
                    <div className="landing-preview__track"><i style={{ width: "65%" }} /></div>
                  </div>
                </div>
              </div>
            </div>
            </Reveal>
            <p className="landing-preview__note">
              Illustrative only — the demo below runs the real application with real APIs.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="landing-section landing-section--tinted" aria-labelledby="how-heading">
          <div className="landing-container">
            <Reveal>
              <h2 id="how-heading" className="landing-section__title">How it works</h2>
            </Reveal>
            <div className="landing-grid landing-grid--4">
              {HOW_IT_WORKS.map((s, i) => (
                <Reveal as="article" key={s.step} className="landing-card" delay={Math.min(i * 50, 200)}>
                  <div className="landing-card__step">{s.step}</div>
                  <h3 className="landing-card__title">{s.title}</h3>
                  <p className="landing-card__body">{s.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Demo CTA */}
        <section className="landing-section landing-section--cta" aria-labelledby="demo-heading">
          <div className="landing-container landing-container--narrow">
            <h2 id="demo-heading" className="landing-section__title">
              See how your learning path changes.
            </h2>
            <p className="landing-section__sub">
              Explore a pre-configured PathFinder learner and experience skill-gap
              analysis, prerequisite-aware learning, assessment, mastery tracking, and
              adaptive recommendations.
            </p>
            <div className="landing-hero__ctas landing-hero__ctas--center">
              {!isAuthenticated ? (
                <>
                  <Link to="/demo" className="landing-cta landing-cta--primary">
                    Try the Demo <ArrowRight size={16} aria-hidden />
                  </Link>
                  <Link to="/login?mode=register" className="landing-cta landing-cta--secondary">
                    Create Your Account
                  </Link>
                </>
              ) : (
                <Link to="/dashboard" className="landing-cta landing-cta--primary">
                  Open Dashboard <ArrowRight size={16} aria-hidden />
                </Link>
              )}
            </div>
            <p className="landing-hero__note landing-hero__note--center">
              <Lock size={12} aria-hidden /> The demo runs in an isolated session — nothing
              you do affects other users.
            </p>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer__inner">
          <span>PathFinder — AI-Powered Personalized Learning Path Recommender</span>
          <span className="landing-footer__links">
            <Link to="/demo">Try Demo</Link>
            <Link to="/login?mode=login">Sign In</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
