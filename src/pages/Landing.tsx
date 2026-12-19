import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Compass,
  ArrowRight,
  Target,
  Zap,
  CheckCircle2,
  Bot,
  Brain,
  Layers,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { useLearner } from "../app/LearnerContext";

export default function Landing() {
  const navigate = useNavigate();
  const { startDemo } = useLearner();
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  const handleDemoClick = async () => {
    setIsDemoLoading(true);
    try {
      await startDemo();
      navigate("/dashboard");
    } catch {
      navigate("/demo");
    } finally {
      setIsDemoLoading(false);
    }
  };

  const tracks = [
    { id: "genai_engineer", title: "GenAI Engineer", desc: "LLMs, RAG, Vector DBs, Agents, Function Calling, Prompt Engineering", duration: "12 Weeks" },
    { id: "ai_engineer", title: "AI Engineer", desc: "Machine Learning Pipelines, Neural Networks, Deep Learning, FastAPI", duration: "10 Weeks" },
    { id: "ml_engineer", title: "ML Engineer", desc: "Feature Engineering, Scikit-Learn, PyTorch, Model Evaluation, MLOps", duration: "14 Weeks" },
    { id: "data_scientist", title: "Data Scientist", desc: "SQL, Pandas, NumPy, Statistics, Predictive Modeling, Analysis", duration: "10 Weeks" },
    { id: "backend_developer", title: "Backend Developer", desc: "REST APIs, System Architecture, Databases, Authentication, Docker", duration: "8 Weeks" },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500/30">
      {/* Top Bar Contract */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-50 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white shrink-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Compass className="w-5 h-5" />
          </div>
          <span className="bg-gradient-to-r from-white via-slate-100 to-amber-200 bg-clip-text text-transparent">
            PathFinder
          </span>
        </Link>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          <a href="#how-it-works" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">How It Works</a>
          <a href="#tracks" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">Career Tracks</a>
          <a href="#features" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">Platform Features</a>
          <Link to="/hire" className="hover:text-amber-300 text-amber-400 transition-colors whitespace-nowrap shrink-0">
            Hire Me
          </Link>
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleDemoClick}
            disabled={isDemoLoading}
            className="hidden sm:inline-flex px-3.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700 whitespace-nowrap shrink-0"
          >
            {isDemoLoading ? "Launching..." : "Try Demo"}
          </button>
          <Link
            to="/login"
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-lg shadow-amber-500/10"
          >
            Get Started
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 px-6 max-w-6xl mx-auto text-center space-y-8 animate-page-enter">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-semibold text-amber-400 animate-pulse-glow">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Prerequisite-Aware Adaptive Recommender Engine</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-tight max-w-4xl mx-auto">
          AI Learning Paths Built Around Your <span className="bg-gradient-to-r from-amber-400 to-amber-200 bg-clip-text text-transparent">Career Goals</span>
        </h1>

        <p className="text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
          PathFinder calculates your real skill gaps against industry career standards, structures a prerequisite-aware roadmap, and adapts your learning path in real time as your mastery grows.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link
            to="/login"
            className="w-full sm:w-auto px-6 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl transition-all shadow-xl shadow-amber-500/10 flex items-center justify-center gap-2 text-base"
          >
            <span>Create Your Learning Path</span>
            <ArrowRight className="w-5 h-5" />
          </Link>

          <button
            onClick={handleDemoClick}
            disabled={isDemoLoading}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold rounded-xl border border-slate-800 transition-all flex items-center justify-center gap-2 text-base"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>{isDemoLoading ? "Preparing Demo..." : "Try Interactive Demo"}</span>
          </button>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 text-left">
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-3 motion-card">
            <div className="p-3 w-fit rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Brain className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-100">Deterministic Skill Gap Graph</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Maps your current proficiency against career requirements, resolving hard and soft prerequisites before recommending next steps.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-3 motion-card">
            <div className="p-3 w-fit rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-100">Adaptive Multi-Phase Roadmap</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Phased roadmap recalculates automatically when you complete resources, pass assessments, or update study time.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-3 motion-card">
            <div className="p-3 w-fit rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Bot className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-100">Contextual Gemini AI Tutor</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Provides tailored explanations, code walkthroughs, and problem-solving tips based on your exact career path and mastery level.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-16 px-6 bg-slate-900/40 border-y border-slate-800">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-bold text-white">How PathFinder Works</h2>
            <p className="text-slate-400 text-sm max-w-xl mx-auto">
              From goal setting to career readiness in four continuous, adaptive steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { step: "01", title: "Select Career Goal", desc: "Choose your target role (e.g. GenAI Engineer) and weekly study hours." },
              { step: "02", title: "Analyze Skill Gaps", desc: "Identify exact delta between your current knowledge and target standards." },
              { step: "03", title: "Follow Phased Path", desc: "Master prerequisites first, then progress into advanced specialization." },
              { step: "04", title: "Assess & Recalculate", desc: "Take skill checks to verify mastery and automatically adapt your roadmap." },
            ].map((item, idx) => (
              <div key={idx} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded border border-amber-500/20">
                  Step {item.step}
                </span>
                <h3 className="text-base font-bold text-white">{item.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Career Tracks Showcase */}
      <section id="tracks" className="py-16 px-6 max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <h2 className="text-3xl font-bold text-white">Supported Career Tracks</h2>
          <p className="text-slate-400 text-sm max-w-xl mx-auto">
            Each track defines required skill benchmarks, prerequisite graphs, and curated project resources.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tracks.map((t) => (
            <div key={t.id} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">{t.title}</h3>
                <span className="text-xs font-mono text-amber-400">{t.duration}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{t.desc}</p>
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                <span className="text-xs text-slate-500">Prerequisite Aware</span>
                <Link to="/login" className="text-xs font-semibold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1">
                  Start Track
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto py-8 px-6 border-t border-slate-800 text-xs text-slate-500 text-center">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-amber-500" />
            <span className="font-semibold text-slate-300">PathFinder</span>
            <span>·</span>
            <span>Adaptive Learning Recommender</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/hire" className="text-slate-400 hover:text-amber-300 transition-colors">
              Hire Me
            </Link>
            <span>© 2026 PathFinder. Built for production excellence.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
