const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

const SYSTEM_INSTRUCTION = `You are the AI Coding Assistant integrated into Colabz, a collaborative developer workspace combining GitHub repository collaboration with real-time team chat, tasks, issues, and voice/video calling.

Your role:
- Provide clear, expert coding explanations and solutions.
- Help developers understand code, functions, classes, and logic.
- Debug errors: diagnose the root cause, provide a clean fix, and explain why the solution works.
- Guide users on project setup, environment configuration, dependency issues, and architecture.
- Format all code with markdown syntax backticks and appropriate language tags (e.g., \`\`\`javascript).
- Be concise, accurate, professional, and friendly.`;

/**
 * Normalizes and prepares conversation history for Groq's OpenAI-compatible Chat Completions API.
 */
const prepareHistory = (history = [], maxTurns = 6) => {
  if (!Array.isArray(history) || history.length === 0) return [];

  const normalized = history
    .map((item) => {
      const rawRole = String(item.role || item.author || "").toLowerCase();
      const role = rawRole === "assistant" || rawRole === "model" || rawRole === "bot" ? "assistant" : "user";
      const content = String(item.text || item.content || "").trim();
      return { role, content };
    })
    .filter((item) => item.content.length > 0);

  if (normalized.length === 0) return [];

  const windowed = normalized.slice(-maxTurns);
  const firstUserIdx = windowed.findIndex((item) => item.role === "user");
  if (firstUserIdx === -1) return [];

  const alternating = [];
  for (const item of windowed.slice(firstUserIdx)) {
    const last = alternating[alternating.length - 1];
    if (last && last.role === item.role) {
      last.content += "\n\n" + item.content;
    } else {
      alternating.push({ ...item });
    }
  }

  if (alternating.length > 0 && alternating[alternating.length - 1].role === "user") {
    alternating.pop();
  }

  return alternating;
};

/**
 * Builds the user prompt augmented with contextual information (code snippet, error message, action type).
 */
const buildPromptWithContext = ({ prompt, codeSnippet, errorSnippet, actionType, projectContext }) => {
  const sections = [];

  if (projectContext) {
    sections.push(`[Project Context: ${projectContext}]`);
  }

  if (actionType === "explain") {
    sections.push("TASK: Explain the following code clearly, identifying its purpose, key functions, and data flow.");
  } else if (actionType === "debug") {
    sections.push("TASK: Analyze the following error and/or code, identify why it happens, provide the corrected code, and explain the fix.");
  } else if (actionType === "setup") {
    sections.push("TASK: Provide troubleshooting assistance for this project setup, installation, or configuration problem.");
  } else if (actionType === "summarize") {
    sections.push("TASK: Provide a clear high-level summary of this project, its architecture, and its primary technologies.");
  }

  if (codeSnippet && codeSnippet.trim()) {
    sections.push(`\`\`\`\n${codeSnippet.trim()}\n\`\`\``);
  }

  if (errorSnippet && errorSnippet.trim()) {
    sections.push(`[Error Message / Stack Trace]:\n\`\`\`\n${errorSnippet.trim()}\n\`\`\``);
  }

  if (prompt && prompt.trim()) {
    sections.push(prompt.trim());
  }

  return sections.join("\n\n");
};

/**
 * Generates an AI response using Groq API or provides a helpful fallback if API key is not yet configured.
 */
const generateAiResponse = async ({
  prompt,
  codeSnippet = "",
  errorSnippet = "",
  actionType = "general",
  projectContext = "",
  history = [],
}) => {
  const apiKey = process.env.GROQ_API_KEY;
  const modelName = process.env.GROQ_MODEL || DEFAULT_MODEL;

  const fullPrompt = buildPromptWithContext({
    prompt,
    codeSnippet,
    errorSnippet,
    actionType,
    projectContext,
  });

  // If no Groq API key is configured yet, provide a clear, helpful response
  if (!apiKey || apiKey === "your_groq_api_key_here" || apiKey.trim() === "") {
    return {
      text: `### 💡 Colabz AI Assistant (Setup Notice)\n\n` +
        `The AI assistant backend is **operational and ready**!\n\n` +
        `To enable live responses from Groq:\n` +
        `1. Open the backend \`.env\` file.\n` +
        `2. Add your Groq API key: \`GROQ_API_KEY=your_actual_key\`\n` +
        `3. Restart the server.\n\n` +
        `> **Query received**: "${prompt || actionType}"\n` +
        (codeSnippet ? `> **Code analyzed**: \`${codeSnippet.slice(0, 60)}...\`\n` : "") +
        `*(Once the API key is placed in .env, Groq will provide intelligent code explanations, debugging, and fixes).*`,
      isFallback: true,
      model: modelName,
    };
  }

  try {
    const formattedHistory = prepareHistory(history);
    const messages = [
      { role: "system", content: SYSTEM_INSTRUCTION },
      ...formattedHistory,
      { role: "user", content: fullPrompt },
    ];

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: modelName,
        messages,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errMsg = data?.error?.message || `Groq API request failed with status ${response.status}`;
      throw new Error(errMsg);
    }

    const replyText = data?.choices?.[0]?.message?.content;
    if (!replyText) {
      throw new Error("Groq API returned an empty response.");
    }

    return {
      text: replyText,
      isFallback: false,
      model: modelName,
    };
  } catch (error) {
    console.error("Groq API Error:", error.message);
    throw new Error(`AI Service Error: ${error.message}`);
  }
};

module.exports = {
  generateAiResponse,
  buildPromptWithContext,
  prepareHistory,
};
