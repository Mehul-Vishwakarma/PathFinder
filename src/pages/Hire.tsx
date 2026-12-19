import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Boxes,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Download,
  Github,
  Layers,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import api from "../services/api";

const EMAIL = "mehulvinodv@gmail.com";
const GITHUB = "https://github.com/Mehul-Vishwakarma";
const LINKEDIN = "https://www.linkedin.com/in/mehulvishwakarma/";

const stats = [
  { value: "33", label: "Vitest / Supertest cases in this repo" },
  { value: "88.50%", label: "Avg. per-parcel accuracy (irrigation ML)" },
  { value: "Top 15", label: "VOID Hacks 7.0, 250+ teams" },
  { value: "8.65", label: "CGPA, B.Tech CSE (AI & ML)" },
];

const stack = [
  "Python",
  "TypeScript",
  "FastAPI",
  "Express",
  "React",
  "Next.js",
  "SQLAlchemy",
  "PostgreSQL",
  "MySQL",
  "Scikit-learn",
  "Pandas",
  "Gemini API",
  "RAG",
  "JWT",
  "Docker",
  "Vercel",
  "Render",
];

const services = [
  {
    icon: Server,
    title: "Backend & APIs",
    body: "FastAPI and Express services with REST contracts, SQLAlchemy models, JWT auth, and ownership checks that hold up under real traffic.",
    points: ["REST API design", "Postgres / MySQL schemas", "Auth & access control"],
  },
  {
    icon: BrainCircuit,
    title: "AI / ML pipelines",
    body: "Deterministic pipelines for feature engineering, model training, and evaluation - so predictions are explainable, not a black box.",
    points: ["Scikit-learn models", "Evaluation & metrics", "Computer vision (MediaPipe)"],
  },
  {
    icon: Bot,
    title: "LLM & RAG features",
    body: "Grounded Gemini and retrieval features: prompt design, context assembly, and guardrails that keep the model inside the product's truth.",
    points: ["Gemini API integration", "Retrieval-augmented answers", "Prompt engineering"],
  },
  {
    icon: Boxes,
    title: "Full-stack products",
    body: "End-to-end builds - typed React frontends, accessible interfaces, and deployments on Vercel and Render with CI you can trust.",
    points: ["React + TypeScript", "Tailwind design systems", "Deploy & CI/CD"],
  },
];

const projects = [
  {
    name: "PathFinder",
    tagline: "AI-powered adaptive learning path recommender",
    tech: "React · TypeScript · Express · JWT · Gemini 2.5 Flash",
    detail:
      "Deterministic prerequisite ordering across 15 skills and 13 edges, with 33 Vitest/Supertest cases. Gemini is limited to grounded explanations; gap analysis and mastery scoring run deterministically.",
    award: "Live product",
    href: "https://path-finder-zeta-blond.vercel.app/",
    featured: true,
  },
  {
    name: "HealthAI Guardian",
    tagline: "Conversational health triage assistant",
    tech: "React · TypeScript · Gemini 2.5 Flash",
    detail:
      "Gemini chat with voice output, a rule-based emergency red-flag detector, and simulated vitals / risk scores. Prototype, not a diagnostic tool.",
    award: "Top 15 / 250+ teams - VOID Hacks 7.0",
    href: "https://healthguardianai-two.vercel.app/",
  },
  {
    name: "FRA Atlas",
    tagline: "Forest Rights Act digitization & decision support",
    tech: "Next.js 15 · React 19 · TypeScript · Leaflet",
    detail:
      "Forest Rights Act claims dashboard with a real Leaflet map over static JSON data; sign-in, OCR and eligibility flows are simulated. Prototype with live demo.",
    award: "Social impact",
    href: "https://fra-prototype-25108.vercel.app",
  },
  {
    name: "Smart Irrigation",
    tagline: "ML soil-moisture & irrigation demand prediction",
    tech: "Python · Scikit-learn · Streamlit",
    detail:
      "Multi-output Random Forest classifier over 20 sensor features in a 2,000-row dataset: 86.75% / 90.75% / 88.00% per-parcel test accuracy (88.50% average).",
    award: "AICTE & Shell India internship",
    href: "https://github.com/Mehul-Vishwakarma/smart-irrigation-mv",
  },
  {
    name: "FitRep",
    tagline: "On-device computer vision rep tracker",
    tech: "Next.js · TypeScript · MediaPipe · Prisma",
    detail:
      "Browser-based rep counting across 33 skeletal landmarks. Video never leaves the device; workout telemetry is persisted with Prisma.",
    award: "Privacy-first",
    href: "https://github.com/Mehul-Vishwakarma/FitRep-AI-Fitness-Tracker",
  },
];

type FormStatus = "idle" | "submitting" | "success" | "error";

export default function Hire() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    role: "",
    message: "",
    website: "",
  });
  const [status, setStatus] = useState<FormStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const update = (field: keyof typeof form) => (value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("submitting");
    setError(null);

    try {
      await api.sendContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        company: form.company.trim() || undefined,
        role: form.role.trim() || undefined,
        message: form.message.trim(),
        website: form.website,
      });
      setStatus("success");
      setForm({ name: "", email: "", company: "", role: "", message: "", website: "" });
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof api.ApiError
          ? err.message
          : "Something went wrong. Please email me directly."
      );
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-600 transition-colors focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/30";

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 selection:bg-amber-500/30">
      {/* Header */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between gap-4 border-b border-slate-800 bg-slate-950/85 px-4 backdrop-blur-md sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 text-lg font-bold tracking-tight text-white">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="bg-gradient-to-r from-white via-slate-100 to-amber-200 bg-clip-text text-transparent">
            PathFinder
          </span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-400 md:flex">
          <a href="#about" className="transition-colors hover:text-slate-100">About</a>
          <a href="#services" className="transition-colors hover:text-slate-100">Services</a>
          <a href="#work" className="transition-colors hover:text-slate-100">Work</a>
          <a href="#contact" className="transition-colors hover:text-slate-100">Contact</a>
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <a
            href={`mailto:${EMAIL}`}
            className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 sm:inline-flex"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            Email me
          </a>
          <a
            href="#contact"
            className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/10 transition-colors hover:bg-amber-400"
          >
            Hire me
          </a>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          <div className="animate-page-enter space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Available for freelance now - full-time from 2027
            </div>

            <div className="space-y-4">
              <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                I build AI products that <span className="text-amber-400">actually ship</span>.
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-slate-400">
                I am Mehul Vishwakarma, a B.Tech CSE (AI &amp; ML) engineer graduating in
                2027. I turn fuzzy AI ideas into deterministic backends, grounded LLM
                features, and interfaces people can trust - from schema to deployment.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <a
                href="#contact"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 shadow-xl shadow-amber-500/10 transition-all hover:bg-amber-400"
              >
                Start a project
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </a>
              <a
                href="#work"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-6 py-3.5 text-base font-semibold text-slate-200 transition-all hover:bg-slate-800"
              >
                See selected work
              </a>
              <a
                href="/resume.pdf"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-800 px-6 py-3.5 text-base font-semibold text-slate-300 transition-all hover:border-slate-700 hover:text-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Resume
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-800 pt-6 text-xs text-slate-400">
              {stats.map((stat, index) => (
                <span key={stat.label} className="flex items-center gap-3">
                  {index > 0 && (
                    <span className="h-1 w-1 rounded-full bg-slate-700" aria-hidden="true" />
                  )}
                  <span>
                    <strong className="font-semibold text-slate-200">{stat.value}</strong>{" "}
                    {stat.label}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Signal card */}
          <div className="animate-fade-in rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-2xl shadow-black/30">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <span className="font-mono-code text-[11px] uppercase tracking-[0.18em] text-slate-500">
                current_focus
              </span>
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                building
              </span>
            </div>

            <div className="space-y-4 py-5 font-mono-code text-[13px] leading-relaxed">
              <p className="text-slate-400">
                <span className="text-amber-400">const</span> focus = {"{"}
              </p>
              <p className="pl-4 text-slate-300">
                role: <span className="text-emerald-300">"AI/ML + backend"</span>,
              </p>
              <p className="pl-4 text-slate-300">
                stack: <span className="text-emerald-300">"Python, FastAPI, React"</span>,
              </p>
              <p className="pl-4 text-slate-300">
                ships: <span className="text-emerald-300">"deterministic systems"</span>,
              </p>
              <p className="pl-4 text-slate-300">
                status: <span className="text-emerald-300">"open_to_work"</span>,
              </p>
              <p className="text-slate-400">{"}"}</p>
            </div>

            <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs text-slate-400">
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Jabalpur, India · IST (UTC+5:30)
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Replies within one business day
              </p>
              <p className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Remote-friendly · async-first
              </p>
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about" className="border-y border-slate-800 bg-slate-900/40">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[0.8fr_1.2fr]">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              The engineer behind the demo
            </h2>
            <div className="space-y-5 text-sm leading-relaxed text-slate-400">
              <p>
                I care about the unglamorous parts that make AI useful: deterministic
                pipelines, prerequisite-aware logic, and backends that stay correct when
                real data shows up. A model is only as good as the system wrapped around
                it - so I build both.
              </p>
              <p>
                I have shipped an adaptive learning recommender, an AI health-assistant
                prototype, a Forest Rights Act claims dashboard prototype, and a
                multi-output irrigation classifier - each built with tests and real
                deployments in mind. I work across the stack:
                typed React on the front, FastAPI or Express on the back, Postgres for
                state, and Gemini where an LLM genuinely helps.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {stack.map((item) => (
                  <span
                    key={item}
                    className="rounded-md border border-slate-800 bg-slate-950/60 px-2.5 py-1 font-mono-code text-[11px] text-slate-300"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Services */}
        <section id="services" className="mx-auto max-w-6xl px-6 py-16">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Work I do well
            </h2>
            <p className="text-sm leading-relaxed text-slate-400">
              Clear scope, working software, and code you can hand to another engineer
              without a translator.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {services.map((service) => {
              const Icon = service.icon;
              return (
                <article
                  key={service.title}
                  className="motion-card rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white">{service.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{service.body}</p>
                  <ul className="mt-4 space-y-1.5 border-t border-slate-800/80 pt-4">
                    {service.points.map((point) => (
                      <li key={point} className="flex items-center gap-2 text-xs text-slate-400">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* Work */}
        <section id="work" className="border-y border-slate-800 bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl space-y-3">
                <h2 className="text-3xl font-bold tracking-tight text-white">
                  Systems I have shipped
                </h2>
              </div>
              <a
                href={GITHUB}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-400 transition-colors hover:text-amber-300"
              >
                More on GitHub
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              {projects.map((project, index) => (
                <a
                  key={project.name}
                  href={project.href}
                  target="_blank"
                  rel="noreferrer"
                  className={[
                    "motion-card group flex flex-col rounded-2xl border border-slate-800 bg-slate-950/70 p-6",
                    project.featured ? "lg:col-span-2 lg:grid lg:grid-cols-[1.4fr_1fr] lg:gap-8" : "",
                  ].join(" ")}
                >
                  <div className="flex flex-col">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-code text-[11px] text-slate-600">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <h3 className="text-lg font-bold text-white">{project.name}</h3>
                        </div>
                        <p className="mt-1 text-sm text-slate-400">{project.tagline}</p>
                      </div>
                      <ArrowUpRight className="h-5 w-5 shrink-0 text-slate-600 transition-colors group-hover:text-amber-400" aria-hidden="true" />
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-slate-400">{project.detail}</p>

                    <p className="mt-4 font-mono-code text-[11px] leading-relaxed text-slate-500">
                      {project.tech}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-800/80 pt-4 lg:mt-0 lg:flex-col lg:items-start lg:justify-end">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {project.award}
                    </span>
                    <span className="text-xs font-semibold text-slate-400 transition-colors group-hover:text-white">
                      View project
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Let's build something real
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-slate-400">
                  Tell me the role, the product, or the problem. I read every message and
                  reply within one business day with a straight answer on fit and
                  next steps.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
                {status === "success" ? (
                  <div className="space-y-4 text-center" role="status" aria-live="polite">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                      <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-white">Message sent</h3>
                    <p className="mx-auto max-w-sm text-sm text-slate-400">
                      Thanks for reaching out. I will get back to you within one business
                      day - usually sooner.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStatus("idle")}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 transition-colors hover:text-amber-300"
                    >
                      Send another message
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="hire-name" className="mb-1 block text-xs font-medium text-slate-300">
                          Your name <span className="text-amber-400">*</span>
                        </label>
                        <input
                          id="hire-name"
                          name="name"
                          type="text"
                          required
                          autoComplete="name"
                          value={form.name}
                          onChange={(event) => update("name")(event.target.value)}
                          placeholder="Alex Mercer"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="hire-email" className="mb-1 block text-xs font-medium text-slate-300">
                          Email <span className="text-amber-400">*</span>
                        </label>
                        <input
                          id="hire-email"
                          name="email"
                          type="email"
                          required
                          autoComplete="email"
                          value={form.email}
                          onChange={(event) => update("email")(event.target.value)}
                          placeholder="alex@company.com"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="hire-company" className="mb-1 block text-xs font-medium text-slate-300">
                          Company <span className="text-slate-600">(optional)</span>
                        </label>
                        <input
                          id="hire-company"
                          name="company"
                          type="text"
                          autoComplete="organization"
                          value={form.company}
                          onChange={(event) => update("company")(event.target.value)}
                          placeholder="Acme Labs"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="hire-role" className="mb-1 block text-xs font-medium text-slate-300">
                          What are you hiring for? <span className="text-slate-600">(optional)</span>
                        </label>
                        <input
                          id="hire-role"
                          name="role"
                          type="text"
                          value={form.role}
                          onChange={(event) => update("role")(event.target.value)}
                          placeholder="Backend engineer, contract project..."
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="hire-message" className="mb-1 block text-xs font-medium text-slate-300">
                        Message <span className="text-amber-400">*</span>
                      </label>
                      <textarea
                        id="hire-message"
                        name="message"
                        required
                        rows={6}
                        value={form.message}
                        onChange={(event) => update("message")(event.target.value)}
                        placeholder="What are you building, what is the timeline, and where do you need help?"
                        className={`${inputClass} resize-y`}
                      />
                      <p className="mt-1.5 text-[11px] text-slate-600">
                        At least 20 characters. No recruiters spam, please - real conversations only.
                      </p>
                    </div>

                    {/* Honeypot - hidden from humans, catches bots. */}
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="hire-website">Website</label>
                      <input
                        id="hire-website"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={form.website}
                        onChange={(event) => update("website")(event.target.value)}
                      />
                    </div>

                    {status === "error" && error && (
                      <p
                        role="alert"
                        className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
                      >
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={status === "submitting"}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/10 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {status === "submitting" ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          Sending...
                        </>
                      ) : (
                        <>
                          Send message
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Contact aside */}
            <aside className="space-y-4 lg:pt-16">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                <h3 className="text-sm font-bold text-white">Direct lines</h3>
                <div className="mt-4 space-y-3">
                  <a
                    href={`mailto:${EMAIL}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3 text-sm text-slate-300 transition-colors hover:border-amber-500/30 hover:text-white"
                  >
                    <Mail className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    <span className="truncate">{EMAIL}</span>
                  </a>
                  <a
                    href={LINKEDIN}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3 text-sm text-slate-300 transition-colors hover:border-amber-500/30 hover:text-white"
                  >
                    <Linkedin className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    LinkedIn
                    <ArrowUpRight className="ml-auto h-4 w-4 text-slate-600" aria-hidden="true" />
                  </a>
                  <a
                    href={GITHUB}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3 text-sm text-slate-300 transition-colors hover:border-amber-500/30 hover:text-white"
                  >
                    <Github className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    GitHub
                    <ArrowUpRight className="ml-auto h-4 w-4 text-slate-600" aria-hidden="true" />
                  </a>
                  <a
                    href="/resume.pdf"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3 text-sm text-slate-300 transition-colors hover:border-amber-500/30 hover:text-white"
                  >
                    <Download className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    Download resume
                    <ArrowUpRight className="ml-auto h-4 w-4 text-slate-600" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                <h3 className="text-sm font-bold text-white">Good fit for</h3>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
                  <li className="flex gap-2">
                    <Code2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                    Backend and API engineering roles
                  </li>
                  <li className="flex gap-2">
                    <BrainCircuit className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                    AI/ML and applied LLM product work
                  </li>
                  <li className="flex gap-2">
                    <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                    Full-stack contract builds
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-6">
                <p className="text-xs leading-relaxed text-amber-100/80">
                  Prefer to see the work first? PathFinder - the adaptive learning engine
                  this page lives in - is a live example of how I build.
                </p>
                <Link
                  to="/"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 transition-colors hover:text-amber-300"
                >
                  Open PathFinder
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-xs text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span className="font-semibold text-slate-300">Mehul Vishwakarma</span>
            <span aria-hidden="true">·</span>
            <span>Software Engineer (AI/ML)</span>
          </div>
          <div className="flex items-center gap-4">
            <a href={`mailto:${EMAIL}`} className="transition-colors hover:text-slate-300">Email</a>
            <a href={GITHUB} target="_blank" rel="noreferrer" className="transition-colors hover:text-slate-300">GitHub</a>
            <a href={LINKEDIN} target="_blank" rel="noreferrer" className="transition-colors hover:text-slate-300">LinkedIn</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
