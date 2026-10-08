import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpen, Check, Copy, X } from "lucide-react";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { LoadingState } from "../components/common/LoadingState";
import { PageHeader } from "../components/common/PageHeader";
import { ChatThread, type ChatMessage } from "../components/tutor/ChatThread";
import { Composer } from "../components/tutor/Composer";
import { useLearner } from "../app/LearnerContext";
import { useAsync } from "../hooks/useAsync";
import { api, ApiError } from "../services/api";
import { humanizeSkillId } from "../utils/format";
import type { AdaptationResult, AIResponse } from "../types/api";

const SUGGESTIONS = [
  "Why am I learning this skill?",
  "What should I learn next?",
  "Can I skip this topic?",
  "Explain this concept simply.",
  "Why did my roadmap change?",
  "What project should I build?",
];

const FOLLOW_UPS = [
  "Give me an example.",
  "Explain it more simply.",
  "How does this connect to my goal?",
];

/** Shown under the answer for a few seconds after copying. */
const COPIED_MS = 2000;

function apiMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 503) {
    return `${error.message} The tutor needs a configured LLM key with remaining quota.`;
  }
  return error instanceof Error ? error.message : String(error);
}

function groundedSummary(response: AIResponse): ChatMessage["grounded"] {
  const context = (response.context ?? {}) as Record<string, unknown>;
  const career = context["career"] as { name?: string } | undefined;
  const gaps = context["active_skill_gaps"];
  const selected = context["selected_skill"] as
    | { current_mastery?: number; gap?: number }
    | undefined;
  return {
    career: career?.name ?? response.target_career,
    openGaps: Array.isArray(gaps) ? gaps.length : 0,
    selectedMastery:
      typeof selected?.current_mastery === "number" ? selected.current_mastery : null,
    selectedGap: typeof selected?.gap === "number" ? selected.gap : null,
  };
}

/**
 * AI tutor Q&A. Every answer comes from POST /api/ai/tutor or
 * POST /api/ai/explain with backend-built PathFinder context; React keeps the
 * latest exchange and input state only.
 *
 * Deliberately NOT a conversation transcript: the backend answers each
 * question statelessly with no memory of earlier turns, so the page shows a
 * single answer at a time instead of implying multi-turn memory it lacks.
 * Skill preselection (and an optional drafted question) can arrive via
 * ?skill= / ?ask= links from other pages — nothing is ever sent without the
 * user tapping or pressing Send.
 */
export default function Tutor() {
  const { learnerId, targetCareer, hoursPerWeek } = useLearner();
  const [searchParams] = useSearchParams();
  const [draft, setDraft] = useState<string>(() => searchParams.get("ask") ?? "");
  const [skillId, setSkillId] = useState<string | null>(() => searchParams.get("skill"));
  const [exchange, setExchange] = useState<{
    question: ChatMessage;
    answer: ChatMessage;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [lastFailed, setLastFailed] = useState<
    { question: string; skill: string | null; mode: "ask" | "explain" } | null
  >(null);

  const path = useAsync<AdaptationResult>(
    useCallback(
      (signal: AbortSignal) =>
        api.recalculate(
          {
            learner_id: learnerId,
            target_career: targetCareer,
            hours_per_week: hoursPerWeek,
          },
          signal,
        ),
      [learnerId, targetCareer, hoursPerWeek],
    ),
    [learnerId, targetCareer, hoursPerWeek],
  );

  const options = useMemo(
    () => (Array.isArray(path.data?.recommendations) ? path.data.recommendations : []),
    [path.data],
  );
  const career = path.data?.target_career ?? null;
  // A ?skill= link may name a skill outside the open gaps; the backend (not
  // React) validates it at send time.
  const effectiveSkill = skillId;

  const runCall = useCallback(
    async (question: string, skill: string | null, mode: "ask" | "explain") => {
      setBusy(true);
      setError(null);
      try {
        const response =
          mode === "ask"
            ? await api.tutor({
                learner_id: learnerId,
                target_career: targetCareer,
                question,
                skill_id: skill,
                hours_per_week: hoursPerWeek,
              })
            : await api.explain({
                learner_id: learnerId,
                target_career: targetCareer,
                skill_id: skill as string,
                hours_per_week: hoursPerWeek,
              });
        // Single-answer view: the new exchange replaces the previous one.
        setExchange({
          question: { id: 1, role: "user", text: question },
          answer: {
            id: 2,
            role: "ai",
            text: response.answer,
            kind: mode === "ask" ? "answer" : "explanation",
            skillId: response.skill_id ?? skill,
            grounded: groundedSummary(response),
          },
        });
        setLastFailed(null);
      } catch (err) {
        setError(apiMessage(err));
        setLastFailed({ question, skill, mode });
      } finally {
        setBusy(false);
      }
    },
    [learnerId, targetCareer, hoursPerWeek],
  );

  /** Ask anything — from the composer, a suggestion, or a follow-up. */
  const ask = useCallback(
    (question: string) => {
      const trimmed = question.trim();
      if (!trimmed || busy) return;
      void runCall(trimmed, effectiveSkill, "ask");
    },
    [busy, runCall, effectiveSkill],
  );

  const handleSend = useCallback(() => {
    if (!draft.trim()) return;
    ask(draft);
    setDraft("");
  }, [draft, ask]);

  /** One tap on a skill explains it — no dropdown, no second button. */
  const handleExplainSkill = useCallback(
    (nextSkill: string) => {
      if (busy) return;
      setSkillId(nextSkill);
      void runCall(
        `Explain ${humanizeSkillId(nextSkill)}.`,
        nextSkill,
        "explain",
      );
    },
    [busy, runCall],
  );

  const handleRetry = useCallback(() => {
    if (!lastFailed || busy) return;
    void runCall(lastFailed.question, lastFailed.skill, lastFailed.mode);
  }, [lastFailed, busy, runCall]);

  const handleCopy = useCallback(async () => {
    if (!exchange || copied) return;
    try {
      await navigator.clipboard.writeText(exchange.answer.text);
    } catch {
      // Clipboard access can be denied (permissions, non-secure context);
      // fall back to selecting via a temporary textarea.
      const area = document.createElement("textarea");
      area.value = exchange.answer.text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_MS);
  }, [exchange, copied]);

  let contextBlock: JSX.Element | null = null;
  if (path.loading) {
    contextBlock = <LoadingState message="Loading your learning context…" />;
  } else if (path.error) {
    const err = path.error;
    contextBlock = (
      <ErrorState
        title={
          err instanceof ApiError && (err.kind === "network" || err.kind === "timeout")
            ? "Backend unreachable"
            : "Could not load learning context"
        }
        message={apiMessage(err)}
        onRetry={path.reload}
      />
    );
  }

  const answerMessages: ChatMessage[] = exchange
    ? [exchange.question, exchange.answer]
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Understand and learn"
        title="AI Tutor"
        description={
          career
            ? `Grounded in your ${career} path — mastery, gaps and roadmap included.`
            : "Grounded in your PathFinder path — mastery, gaps and roadmap included."
        }
        actions={
          <span className="badge badge--neutral">Learner #{learnerId}</span>
        }
      />

      <div className="stack-16" style={{ marginTop: 16 }}>
        {contextBlock}

        <section className="card" aria-labelledby="tutor-ask-title">
          <div className="card__title" id="tutor-ask-title">
            Ask the tutor
          </div>

          <div style={{ marginTop: 12 }}>
            <span className="metric__label">Suggested questions — tap to ask</span>
            <div className="row" style={{ marginTop: 6 }}>
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="chip chip--button"
                  disabled={busy}
                  onClick={() => ask(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          {options.length > 0 ? (
            <div style={{ marginTop: 14 }}>
              <span className="metric__label">Explain a skill — tap to explain</span>
              <div className="row" style={{ marginTop: 6 }}>
                {options.slice(0, 6).map((rec) => (
                  <button
                    key={rec.skill_id}
                    type="button"
                    className="chip chip--button"
                    disabled={busy}
                    onClick={() => handleExplainSkill(rec.skill_id)}
                  >
                    <BookOpen size={13} aria-hidden /> {humanizeSkillId(rec.skill_id)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {effectiveSkill ? (
            <p className="subtle" style={{ marginTop: 12 }}>
              Questions are scoped to {humanizeSkillId(effectiveSkill)}.{" "}
              <button
                type="button"
                className="auth__switch-btn"
                onClick={() => setSkillId(null)}
              >
                Ask generally instead <X size={12} aria-hidden />
              </button>
            </p>
          ) : null}

          <div style={{ marginTop: 14 }}>
            <Composer
              value={draft}
              busy={busy}
              onChange={setDraft}
              onSend={handleSend}
            />
          </div>
        </section>

        <section className="card" aria-labelledby="tutor-answer-title">
          <div className="row row--spread">
            <div className="card__title" id="tutor-answer-title">
              Answer
            </div>
            {exchange && !busy ? (
              <button
                type="button"
                className="button button--secondary button--small"
                onClick={handleCopy}
              >
                {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}{" "}
                {copied ? "Copied" : "Copy"}
              </button>
            ) : null}
          </div>

          {exchange || busy ? (
            <div style={{ marginTop: 12 }}>
              <ChatThread
                messages={answerMessages}
                thinking={busy}
                error={error}
                onRetry={handleRetry}
                onDismissError={() => {
                  setError(null);
                  setLastFailed(null);
                }}
              />
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              <EmptyState
                icon="✎"
                title="No answer yet"
                message="Tap a suggestion or skill above, or type your own question. The tutor explains PathFinder's decisions — it never changes them."
              />
            </div>
          )}

          {exchange && !busy && !error ? (
            <div style={{ marginTop: 14 }}>
              <span className="metric__label">Follow up — tap to ask</span>
              <div className="row" style={{ marginTop: 6 }}>
                {FOLLOW_UPS.map((followUp) => (
                  <button
                    key={followUp}
                    type="button"
                    className="chip chip--button"
                    onClick={() => ask(followUp)}
                  >
                    {followUp}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </>
  );
}
