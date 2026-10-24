import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;

export async function generateAIExplain(
  targetCareer: string,
  skillId: string,
  focus?: string | null
): Promise<string> {
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are PathFinder's Senior AI Tutor.
Learner's Target Career: ${targetCareer}
Skill to Explain: ${skillId}
Focus Area: ${focus || "Core concepts, architecture, and practical usage"}

Provide a clear, structured, and highly practical explanation formatted with clean markdown headers and code/architectural snippets if applicable.
Explain:
1. High-level concept & why it matters for a ${targetCareer}.
2. Key architectural components / mechanics.
3. Code or implementation example.
4. Top 3 common pitfalls or best practices.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      if (response.text) return response.text;
    } catch (err) {
      console.warn("Gemini API call failed, falling back to structured tutor:", err);
    }
  }

  // Fallback structured explanation
  const formattedSkill = skillId
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return `### Understanding ${formattedSkill} for ${targetCareer}

${formattedSkill} is a foundational pillar for modern **${targetCareer}** roles.

#### 1. Why it Matters
Mastering ${formattedSkill} enables you to design production-grade, efficient software pipelines. It bridges theoretical fundamentals with practical engineering requirements.

#### 2. Key Architectural Mechanics
- **Modularity:** Isolating logic into clear, testable components.
- **Reliability:** Handling edge cases, rate limits, and failure modes gracefully.
- **Scalability:** Ensuring performance remains stable under production load.

#### 3. Code Example
\`\`\`python
# Practical implementation pattern for ${skillId}
def execute_${skillId}_pipeline(input_data: dict) -> dict:
    """
    Executes core ${formattedSkill} operations.
    """
    processed = process_inputs(input_data)
    result = perform_core_logic(processed)
    return {"status": "success", "data": result}
\`\`\`

#### 4. Top Best Practices
1. **Measure First:** Benchmark latency and accuracy before optimizing.
2. **Handle Errors Early:** Always validate inputs before passing them to heavy processing steps.
3. **Iterative Refinement:** Start with a clean working baseline before layering complexity.`;
}

export async function generateAITutorAnswer(
  targetCareer: string,
  question: string,
  skillId?: string | null
): Promise<string> {
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are PathFinder's AI Tutor helping a learner pursuing the career path of ${targetCareer}.
Skill Context: ${skillId || "General Learning Path"}
Learner Question: "${question}"

Answer the question clearly, constructively, and thoroughly. Format with markdown headings, bullet points, and code blocks where appropriate. Give direct, actionable guidance.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      if (response.text) return response.text;
    } catch (err) {
      console.warn("Gemini API call failed, falling back to structured answer:", err);
    }
  }

  // Fallback answer
  return `### Guidance on: "${question}"

Great question! When building toward **${targetCareer}**${skillId ? ` with focus on **${skillId}**` : ""}, it is important to connect theoretical principles with actual implementation.

#### Key Answer Breakdown
1. **Core Insight:** Step-by-step resolution requires understanding the data flow and system constraints.
2. **Practical Approach:** Break down the problem into smaller testable modules, test each part independently, and measure outputs against expected baselines.
3. **Recommended Next Step:** Practice by applying this concept to a mini project in your roadmap or trying out the relevant assessment question!`;
}
