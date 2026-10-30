import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useLearner } from "../app/LearnerContext";
import api from "../services/api";
import { Bot, Send, Sparkles, BookOpen, User as UserIcon } from "lucide-react";

interface Message {
  sender: "user" | "tutor";
  text: string;
}

export default function Tutor() {
  const { learner } = useLearner();
  const location = useLocation();
  const initialSkill = location.state?.skill_id;

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialSkill && learner) {
      setLoading(true);
      api
        .explain({
          learner_id: learner.learner_id,
          target_career: learner.target_career || "genai_engineer",
          skill_id: initialSkill,
          hours_per_week: learner.hours_per_week || 10,
        })
        .then((res) => {
          setMessages([
            {
              sender: "tutor",
              text: res.answer,
            },
          ]);
        })
        .catch((err) => console.error("Error explaining skill:", err))
        .finally(() => setLoading(false));
    } else {
      setMessages([
        {
          sender: "tutor",
          text: `Hello ${learner?.name || "Learner"}! I am your PathFinder Tutor. I am configured with your target career profile (${learner?.target_career?.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}). Ask me any question about concepts, code implementations, or study strategies!`,
        },
      ]);
    }
  }, [initialSkill, learner]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || !learner) return;

    const userText = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setLoading(true);

    try {
      const res = await api.tutor({
        learner_id: learner.learner_id,
        target_career: learner.target_career || "genai_engineer",
        question: userText,
        hours_per_week: learner.hours_per_week || 10,
      });

      setMessages((prev) => [...prev, { sender: "tutor", text: res.answer }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "tutor",
          text: `I ran into an issue processing your question: ${err.message || "Unknown error"}. Please try again!`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto h-[calc(100vh-10rem)] flex flex-col animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight flex items-center gap-2.5">
          <Bot className="w-7 h-7 text-[var(--accent-gold)]" />
          <span>PathFinder Tutor</span>
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Instant contextual explanations powered by Google Gemini API & learner profile context.
        </p>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-6 overflow-y-auto space-y-4">
        {messages.map((m, idx) => {
          const isUser = m.sender === "user";
          return (
            <div
              key={idx}
              className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 flex items-center justify-center text-[var(--accent-gold)] shrink-0">
                  <Bot className="w-4 h-4" aria-hidden="true" />
                </div>
              )}

              <div
                className={`max-w-2xl p-4 rounded-2xl text-[10px] sm:text-sm leading-relaxed ${
                  isUser
                    ? "bg-[var(--accent-gold)] text-[var(--text-main)] font-medium rounded-tr-none"
                    : "bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-main)] rounded-tl-none whitespace-pre-wrap"
                }`}
              >
                {m.text}
              </div>

              {isUser && (
                <div className="w-8 h-8 rounded-xl bg-[var(--bg-card-hover)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-muted)] shrink-0">
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-xl bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 flex items-center justify-center text-[var(--accent-gold)] shrink-0">
              <Bot className="w-4 h-4 animate-spin" aria-hidden="true" />
            </div>
            <div className="bg-[var(--bg-primary)] border border-[var(--border-color)] p-4 rounded-2xl text-[10px] text-[var(--text-muted)] flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold)] animate-pulse" />
              <span>Analyzing profile and generating Gemini explanation...</span>
            </div>
          </div>
        )}
      </div>

      {/* Form Input */}
      <form onSubmit={handleSend} className="relative">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about your learning path (e.g. How does chunking affect RAG accuracy?)..."
          className="w-full pl-4 pr-12 py-3 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl text-[var(--text-main)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="absolute right-2 top-2 p-3 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)] disabled:opacity-50 text-[var(--text-main)] rounded-lg transition-colors"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
