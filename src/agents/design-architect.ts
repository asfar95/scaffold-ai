import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config.js";
import { extractJSON } from "../utils/json-extractor.js";
import type { ParsedRequirements, DesignSpec } from "../types.js";

const client = new Anthropic();

export async function createDesignSpec(
  requirements: ParsedRequirements,
  onProgress: (msg: string) => void
): Promise<DesignSpec> {
  onProgress("Creating design system with Claude...");

  const stream = client.messages.stream({
    model: config.models.designArchitect,
    max_tokens: config.maxTokens.designArchitect,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    thinking: { type: config.thinking.designArchitect } as any,
    messages: [
      {
        role: "user",
        content: `You are a senior UI/UX designer and design systems architect. Create a complete, cohesive design specification.

PROJECT: ${requirements.projectName}
DESCRIPTION: ${requirements.description}
TONE: ${requirements.tone}
COLOR THEME: ${requirements.colorTheme}
PAGES: ${requirements.pages.map((p) => p.name).join(", ")}
FEATURES: ${requirements.coreFeatures.map((f) => f.name).join(", ")}

Return ONLY a JSON object with this exact structure. No explanation, no markdown fences — raw JSON only.

{
  "colorPalette": {
    "primary": "#3B82F6",
    "primaryLight": "#93C5FD",
    "primaryDark": "#1D4ED8",
    "secondary": "#8B5CF6",
    "accent": "#06B6D4",
    "background": "#FFFFFF",
    "surface": "#F9FAFB",
    "text": "#111827",
    "textSecondary": "#6B7280",
    "border": "#E5E7EB",
    "success": "#10B981",
    "warning": "#F59E0B",
    "error": "#EF4444"
  },
  "typography": {
    "fontFamily": "Inter",
    "headingFamily": "Plus Jakarta Sans",
    "sizes": {
      "xs": 12, "sm": 14, "base": 16, "lg": 18,
      "xl": 20, "2xl": 24, "3xl": 30, "4xl": 36
    },
    "weights": {
      "normal": 400, "medium": 500, "semibold": 600, "bold": 700
    }
  },
  "spacing": {
    "unit": 4,
    "scale": [0, 4, 8, 12, 16, 24, 32, 48, 64, 96]
  },
  "borderRadius": "8px",
  "shadows": [
    "0 1px 3px rgba(0,0,0,0.12)",
    "0 4px 6px rgba(0,0,0,0.07)",
    "0 10px 15px rgba(0,0,0,0.1)"
  ],
  "components": [
    {
      "name": "ComponentName",
      "type": "button",
      "variants": ["primary", "secondary", "ghost"],
      "props": [
        { "name": "label", "type": "string", "description": "Button text" },
        { "name": "onClick", "type": "() => void", "description": "Click handler" }
      ],
      "description": "What this component does and when to use it"
    }
  ],
  "pageLayouts": [
    {
      "pageName": "Page Name",
      "route": "/route",
      "layout": "centered",
      "sections": [
        {
          "name": "SectionName",
          "component": "ComponentName",
          "props": {},
          "order": 1
        }
      ]
    }
  ]
}

Component type values must be exactly one of: "button", "card", "input", "nav", "modal", "table", "form", "hero", "sidebar", "custom".
Layout values must be exactly one of: "full-width", "sidebar", "centered", "split".

Rules:
- Choose colors that match the "${requirements.tone}" tone and "${requirements.colorTheme}" theme
- Generate at least 8 components covering all UI patterns in the feature list
- Every page listed must appear in pageLayouts
- Use real Google Fonts (fontFamily and headingFamily must be valid Google Font names)`,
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
        onProgress(`Designing system... (${fullText.length} chars)`);
      }
    }
  }

  onProgress("Design spec generated — parsing...");

  const design = extractJSON(fullText) as DesignSpec;

  // Validate required fields
  if (!design.colorPalette?.primary) {
    throw new Error("Design architect response missing colorPalette.primary");
  }
  if (!design.typography?.fontFamily) {
    throw new Error("Design architect response missing typography.fontFamily");
  }
  if (!Array.isArray(design.components) || design.components.length === 0) {
    throw new Error("Design architect returned no components");
  }
  if (!Array.isArray(design.pageLayouts) || design.pageLayouts.length === 0) {
    throw new Error("Design architect returned no pageLayouts");
  }

  onProgress(
    `Design system ready — ${design.colorPalette.primary} primary, ${design.components.length} components, ${design.pageLayouts.length} layouts`
  );
  return design;
}
