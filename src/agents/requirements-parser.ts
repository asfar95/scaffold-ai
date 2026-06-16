import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config.js";
import { extractJSON } from "../utils/json-extractor.js";
import type { ParsedRequirements } from "../types.js";

const client = new Anthropic();

export async function parseRequirements(
  rawRequirements: string,
  onProgress: (msg: string) => void
): Promise<ParsedRequirements> {
  onProgress("Analyzing business requirements with Claude...");

  const stream = client.messages.stream({
    model: config.models.requirementsParser,
    max_tokens: config.maxTokens.requirementsParser,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    thinking: { type: config.thinking.requirementsParser } as any,
    messages: [
      {
        role: "user",
        content: `You are a senior product architect. Parse these business requirements into a structured specification for building a web application.

BUSINESS REQUIREMENTS:
${rawRequirements}

Return ONLY a JSON object with this exact structure. No explanation, no markdown fences — raw JSON only.

{
  "projectName": "kebab-case-name",
  "description": "1-2 sentence summary of what the app does",
  "targetUsers": ["persona 1", "persona 2"],
  "coreFeatures": [
    {
      "name": "Feature Name",
      "description": "What this feature does",
      "priority": "must-have",
      "components": ["ComponentName", "ComponentName"]
    }
  ],
  "userFlows": [
    {
      "name": "Flow Name",
      "steps": ["Step 1", "Step 2", "Step 3"],
      "startPage": "PageName",
      "endPage": "PageName"
    }
  ],
  "dataModels": [
    {
      "name": "ModelName",
      "fields": [
        { "name": "id", "type": "string", "required": true },
        { "name": "createdAt", "type": "Date", "required": true }
      ],
      "relationships": ["belongs to User", "has many Items"]
    }
  ],
  "pages": [
    {
      "name": "Page Name",
      "route": "/route",
      "description": "What this page shows and does",
      "components": ["ComponentName"],
      "isAuthRequired": false
    }
  ],
  "techStack": {
    "frontend": "Next.js",
    "styling": "Tailwind CSS",
    "stateManagement": "React Context",
    "backend": "Next.js API Routes",
    "database": "PostgreSQL"
  },
  "colorTheme": "light",
  "tone": "professional"
}

Priority values must be exactly: "must-have", "should-have", or "nice-to-have".
Color theme values must be exactly: "light", "dark", or "both".
Tone values must be exactly: "professional", "playful", "minimal", or "bold".

Be thorough — infer implied features and standard pages (Home, Login, Dashboard, Profile, etc.).
Always include at least 4 pages and 3 data models.`,
      },
    ],
  });

  let fullText = "";
  let lastProgressLen = 0;
  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      fullText += event.delta.text;
      if (fullText.length - lastProgressLen > 400) {
        lastProgressLen = fullText.length;
        onProgress(`Parsing requirements... (${fullText.length} chars)`);
      }
    }
  }

  onProgress("Requirements parsed — extracting structured spec...");

  const parsed = extractJSON(fullText) as ParsedRequirements;

  // Validate required top-level fields
  const required = ["projectName", "pages", "coreFeatures", "dataModels", "techStack"] as const;
  for (const field of required) {
    if (!parsed[field]) {
      throw new Error(`Requirements parser response missing required field: "${field}"`);
    }
  }
  if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) {
    throw new Error("Requirements parser returned no pages");
  }

  onProgress(
    `Identified ${parsed.pages.length} pages, ${parsed.coreFeatures.length} features, ${parsed.dataModels.length} data models`
  );
  return parsed;
}
