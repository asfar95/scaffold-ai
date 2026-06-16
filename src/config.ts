import "dotenv/config";

export const config = {
  models: {
    // Stage 1 — parse raw text into structured JSON (moderate output)
    requirementsParser: process.env.MODEL_REQUIREMENTS ?? "claude-sonnet-4-6",
    // Stage 2 — design system JSON (moderate output)
    designArchitect: process.env.MODEL_DESIGN ?? "claude-sonnet-4-6",
    // Stage 4 — full Next.js app generation (up to 32k output tokens, keep Opus)
    codeGenerator: process.env.MODEL_CODE ?? "claude-opus-4-8",
  },
  maxTokens: {
    requirementsParser: parseInt(process.env.MAX_TOKENS_REQUIREMENTS ?? "8000"),
    designArchitect: parseInt(process.env.MAX_TOKENS_DESIGN ?? "8000"),
    codeGenerator: parseInt(process.env.MAX_TOKENS_CODE ?? "32000"),
  },
  // Set to "disabled" to skip thinking on stages that don't need deep reasoning
  thinking: {
    requirementsParser: (process.env.THINKING_REQUIREMENTS ?? "adaptive") as "adaptive" | "disabled",
    designArchitect: (process.env.THINKING_DESIGN ?? "adaptive") as "adaptive" | "disabled",
    codeGenerator: (process.env.THINKING_CODE ?? "adaptive") as "adaptive" | "disabled",
  },
  server: {
    port: parseInt(process.env.PORT ?? "3004"),
  },
};
