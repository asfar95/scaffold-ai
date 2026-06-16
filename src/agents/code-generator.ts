import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config.js";
import { extractFiles } from "../utils/file-extractor.js";
import type { ParsedRequirements, DesignSpec, FigmaResult, GeneratedApp } from "../types.js";

const client = new Anthropic();

export async function generateApplication(
  requirements: ParsedRequirements,
  design: DesignSpec,
  figma: FigmaResult,
  onProgress: (msg: string) => void
): Promise<GeneratedApp> {
  onProgress("Generating complete Next.js application with Claude...");

  const colorVars = Object.entries(design.colorPalette)
    .map(([k, v]) => `  --color-${k.replace(/([A-Z])/g, "-$1").toLowerCase()}: ${v};`)
    .join("\n");

  const pageList = requirements.pages
    .map((p) => `- ${p.name} at ${p.route} — ${p.description}${p.isAuthRequired ? " (auth required)" : ""}`)
    .join("\n");

  const modelList = requirements.dataModels
    .map((m) => `- ${m.name}: ${m.fields.map((f) => `${f.name}:${f.type}${f.required ? "" : "?"}`).join(", ")}`)
    .join("\n");

  const featureList = requirements.coreFeatures
    .map((f) => `- [${f.priority}] ${f.name}: ${f.description}`)
    .join("\n");

  const stream = client.messages.stream({
    model: config.models.codeGenerator,
    max_tokens: config.maxTokens.codeGenerator,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    thinking: { type: config.thinking.codeGenerator } as any,
    messages: [
      {
        role: "user",
        content: `You are an expert React/Next.js engineer. Generate a complete, production-ready Next.js 14 application.

PROJECT: ${requirements.projectName}
DESCRIPTION: ${requirements.description}
FIGMA FILE: ${figma.fileUrl}

DESIGN TOKENS:
- Primary color: ${design.colorPalette.primary}
- Background: ${design.colorPalette.background}
- Surface: ${design.colorPalette.surface}
- Text: ${design.colorPalette.text}
- Text secondary: ${design.colorPalette.textSecondary}
- Border: ${design.colorPalette.border}
- Body font: ${design.typography.fontFamily}
- Heading font: ${design.typography.headingFamily}
- Border radius: ${design.borderRadius}

CSS VARIABLES (already in globals.css):
${colorVars}

PAGES:
${pageList}

DATA MODELS:
${modelList}

FEATURES:
${featureList}

OUTPUT FORMAT — use XML file tags. Each file must use this exact format:
<file path="relative/path/from/root" type="page|component|api|config|style|util">
file content here
</file>

Generate ALL of the following files:

CONFIG FILES:
1. <file path="package.json" type="config"> — Next.js 14, Tailwind CSS 3, TypeScript, clsx, lucide-react
2. <file path="tsconfig.json" type="config">
3. <file path="tailwind.config.ts" type="config"> — extend theme with exact hex values from design tokens above
4. <file path="next.config.ts" type="config">
5. <file path=".eslintrc.json" type="config">

STYLES:
6. <file path="app/globals.css" type="style"> — import Google Fonts (${design.typography.fontFamily}, ${design.typography.headingFamily}), define CSS variables:
:root {
${colorVars}
}

ROOT LAYOUT & HOME:
7. <file path="app/layout.tsx" type="page"> — root layout, metadata, font setup. Comment: /* Figma: ${figma.fileUrl} */
8. <file path="app/page.tsx" type="page"> — stunning landing page with hero, features section, CTA

PAGES (one file per page):
${requirements.pages
  .filter((p) => p.route !== "/")
  .map((p, i) => `${9 + i}. <file path="app${p.route === "/" ? "" : p.route}/page.tsx" type="page"> — ${p.name}: ${p.description}`)
  .join("\n")}

SHARED COMPONENTS (in components/ folder):
- Navbar.tsx — sticky nav with logo, links, CTA button, mobile menu
- Footer.tsx — links, copyright, social icons
- Button.tsx — variants: primary, secondary, ghost, danger; sizes: sm, md, lg
- Card.tsx — with optional header, body, footer slots
- Input.tsx — with label, error state, helper text
- Badge.tsx — variants: success, warning, error, info, default
- Modal.tsx — accessible dialog with overlay
- LoadingSpinner.tsx — centered animated spinner
- EmptyState.tsx — empty state with icon, title, description, optional CTA

API ROUTES:
- <file path="app/api/${requirements.dataModels[0]?.name.toLowerCase() ?? "items"}/route.ts" type="api"> — GET (list) and POST (create)
- <file path="app/api/${requirements.dataModels[0]?.name.toLowerCase() ?? "items"}/[id]/route.ts" type="api"> — GET, PUT, DELETE by id

LIBRARY:
- <file path="lib/types.ts" type="util"> — TypeScript interfaces for all data models
- <file path="lib/utils.ts" type="util"> — cn() helper using clsx, formatDate, formatCurrency, truncate, generateId
- <file path="lib/constants.ts" type="util"> — APP_NAME, navigation links, any app-wide constants

QUALITY RULES:
- Use Tailwind CSS for ALL styling — no inline styles, no CSS modules
- Reference design tokens via: className="text-[var(--color-primary)]" or style={{ color: 'var(--color-primary)' }}
- Every page must be visually complete with real content — no lorem ipsum
- Use lucide-react for all icons
- Add proper TypeScript interfaces for all component props
- Include loading and empty states on data-fetching pages
- Make the UI genuinely impressive — this is a portfolio showcase

Start generating now. Output each file completely — do not truncate or abbreviate any file.`,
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
      if (fullText.length - lastProgressLen > 2000) {
        lastProgressLen = fullText.length;
        const filesSoFar = (fullText.match(/<\/file>/g) ?? []).length;
        onProgress(`Generating code... ${filesSoFar} files done (${Math.round(fullText.length / 1000)}k chars)`);
      }
    }
  }

  onProgress("Code generation complete — extracting files...");

  const files = extractFiles(fullText);
  onProgress(`Extracted ${files.length} files`);

  return {
    projectName: requirements.projectName,
    outputDir: `generated/${requirements.projectName}`,
    files,
  };
}
