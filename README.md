# scaffold-ai

> Write a paragraph. Get a Figma file and a complete Next.js app — automatically.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Claude Opus](https://img.shields.io/badge/Claude_Opus_4.8-Code_Gen-7C3AED?style=flat-square)](https://anthropic.com)
[![Claude Sonnet](https://img.shields.io/badge/Claude_Sonnet_4.6-Parsing-A855F7?style=flat-square)](https://anthropic.com)
[![Figma API](https://img.shields.io/badge/Figma_REST_API-Design-06B6D4?style=flat-square&logo=figma&logoColor=white)](https://www.figma.com/developers)
[![Next.js](https://img.shields.io/badge/Next.js_14-Generated-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)

---

## How it works

```
 Plain-English Requirements
 "Build a SaaS dashboard for remote teams..."
              │
              ▼
 ┌─────────────────────────────────────────────────────────┐
 │                    scaffold-ai pipeline                  │
 │                                                         │
 │  Stage 1 ──► Stage 2 ──► Stage 3 ──► Stage 4 ──► Stage 5│
 │  Parse       Design      Figma       Code         Ship   │
 └─────────────────────────────────────────────────────────┘
              │
              ▼
 ┌────────────────────┐   ┌──────────────────────────────┐
 │  Real Figma File   │   │  Complete Next.js Application│
 │  (design spec +    │   │  (all pages, components,     │
 │   color palette +  │   │   API routes, TypeScript)    │
 │   component docs)  │   │   → pushed to GitHub repo    │
 └────────────────────┘   └──────────────────────────────┘
```

---

## Architecture

```mermaid
flowchart TD
    USER(["🖥️  Browser UI\nRequirements textarea\n+ Live progress stream"])

    subgraph SERVER["  Express Server · TypeScript · Port 3004  "]
        direction TB
        PIPE["🔀  pipeline.ts\nOrchestrator + SSE emitter"]
        CONFIG["⚙️  config.ts\nModel · tokens · thinking"]
    end

    subgraph PIPELINE["  5-Stage AI Pipeline  "]
        direction TB
        S1["📋  Stage 1 — Requirements Parser\n─────────────────────────────\nModel: Claude Sonnet 4.6\nOutput: pages · features · data models\n        user flows · tech stack · tone"]

        S2["🎨  Stage 2 — Design Architect\n─────────────────────────────\nModel: Claude Sonnet 4.6\nOutput: color palette · typography\n        component library · page layouts"]

        S3["✏️  Stage 3 — Figma Generator\n─────────────────────────────\nAPI: Figma REST API\nOutput: design spec as structured\n        comments on a real Figma file"]

        S4["⚙️  Stage 4 — Code Generator\n─────────────────────────────\nModel: Claude Opus 4.8 · 32k tokens\nAdaptive thinking enabled\nOutput: all pages · components\n        API routes · lib utilities"]

        S5["🚀  Stage 5 — App Runner\n─────────────────────────────\nNode.js · Octokit\nnpm install · tsc check\nGitHub repo creation + push"]
    end

    subgraph APIS["  External APIs  "]
        ANTHROPIC(["🤖 Anthropic API\nclaude-sonnet-4-6\nclaude-opus-4-8"])
        FIGMA(["🖌️ Figma REST API\napi.figma.com/v1\nfree tier · no Dev seat"])
        GITHUB(["🐙 GitHub REST API\noctokit\noptional"])
    end

    subgraph OUTPUTS["  Outputs  "]
        FIGMAFILE["Figma File\ndesign-spec.json\n+ 6 comment blocks"]
        APPFILES["Next.js App\ngenerated/project-name/\nall files on disk"]
        REPO["GitHub Repo\npublic · README\nready to clone"]
    end

    USER -->|"POST /run-pipeline\nrequirements text"| PIPE
    PIPE <-->|"SSE events\nlive stage updates"| USER
    CONFIG -.->|"model config"| PIPE
    PIPE --> S1 --> S2 --> S3 --> S4 --> S5

    S1 & S2 & S4 <-->|"streaming API calls"| ANTHROPIC
    S3 <-->|"REST API calls"| FIGMA
    S5 <-->|"git tree + blobs"| GITHUB

    S3 --> FIGMAFILE
    S5 --> APPFILES
    S5 --> REPO
```

---

## Data flow between stages

```mermaid
flowchart LR
    IN(["📝 Raw text\nrequirements"])

    subgraph P1["Stage 1"]
        P1L["ParsedRequirements\n─────────────\nprojectName\npages[]\ncoreFeatures[]\ndataModels[]\nuserFlows[]\ntone · colorTheme"]
    end

    subgraph P2["Stage 2"]
        P2L["DesignSpec\n─────────────\ncolorPalette\ntypography\ncomponents[]\npageLayouts[]\nborderRadius\nshadows[]"]
    end

    subgraph P3["Stage 3"]
        P3L["FigmaResult\n─────────────\nfileKey\nfileUrl\nframeIds{}\ncomponentIds{}"]
    end

    subgraph P4["Stage 4"]
        P4L["GeneratedApp\n─────────────\nprojectName\noutputDir\nfiles[]\n  path · content · type"]
    end

    subgraph P5["Stage 5"]
        P5L["GeneratedApp\n─────────────\n+ githubUrl\n+ manifest.json\n+ design-spec.json"]
    end

    OUT(["✅ Done"])

    IN --> P1L --> P2L --> P3L --> P4L --> P5L --> OUT
```

---

## Pipeline stages

| # | Stage | Model / Tool | Input | Output |
|---|---|---|---|---|
| 1 | Requirements Parser | Claude Sonnet 4.6 | Raw requirements text | Structured JSON spec |
| 2 | Design Architect | Claude Sonnet 4.6 | Parsed spec | Full design system |
| 3 | Figma Generator | Figma REST API | Design spec | Real Figma file with comments |
| 4 | Code Generator | Claude Opus 4.8 | Spec + design + figma URL | Complete Next.js app files |
| 5 | App Runner | Node.js + Octokit | Generated files | Disk + GitHub repo |

All stages stream progress live to the browser via **Server-Sent Events**.

---

## Project structure

```
scaffold-ai/
├── src/
│   ├── agents/
│   │   ├── requirements-parser.ts   # Stage 1 — Claude Sonnet
│   │   ├── design-architect.ts      # Stage 2 — Claude Sonnet
│   │   ├── figma-generator.ts       # Stage 3 — Figma REST API
│   │   ├── code-generator.ts        # Stage 4 — Claude Opus
│   │   └── app-runner.ts            # Stage 5 — Node.js + Octokit
│   ├── utils/
│   │   ├── json-extractor.ts        # 4-strategy LLM JSON extraction
│   │   └── file-extractor.ts        # XML <file> tag parser for code output
│   ├── config.ts                    # All model/token/thinking settings from env
│   ├── pipeline.ts                  # Orchestrator — sequences stages, emits SSE
│   ├── server.ts                    # Express server + concurrent run guard
│   └── types.ts                     # Shared TypeScript interfaces
├── public/
│   └── index.html                   # Dark-mode UI with live log stream
├── generated/                       # Output directory (git-ignored)
│   └── <project-name>/
│       ├── app/                     # Next.js pages
│       ├── components/              # Shared React components
│       ├── lib/                     # Types, utils, constants
│       ├── design-spec.json         # Full design spec + Figma metadata
│       └── pipeline-manifest.json   # Run metadata
├── .env.example
└── package.json
```

---

## Setup

### 1 — Clone and install

```bash
git clone https://github.com/your-username/scaffold-ai
cd scaffold-ai
npm install
cp .env.example .env
```

### 2 — Get your API keys

**Anthropic** (required)
```
anthropic.com → API → Create key
```

**Figma** (required — free account works, no Dev seat needed)
```
1. figma.com → profile icon → Settings → Security → Generate new token
2. Create a blank design file → copy key from URL:
   figma.com/design/THIS_IS_THE_KEY/My-File
```

**GitHub** (optional — enables auto repo creation)
```
github.com → Settings → Developer settings → Personal access tokens → Fine-grained
Scopes: Contents (read + write), Metadata (read)
```

### 3 — Configure `.env`

```env
ANTHROPIC_API_KEY=sk-ant-...
FIGMA_ACCESS_TOKEN=figd_...
FIGMA_FILE_KEY=ABC123xyz
GITHUB_TOKEN=ghp_...          # optional
```

### 4 — Run

```bash
npm run dev
```

Open **http://localhost:3004**, paste your requirements, click **Run Pipeline**.

---

## Configuration

All model settings are in `.env` — no code changes needed:

```env
# Which model runs each stage
MODEL_REQUIREMENTS=claude-sonnet-4-6   # Stage 1 — structured JSON, moderate output
MODEL_DESIGN=claude-sonnet-4-6          # Stage 2 — structured JSON, moderate output
MODEL_CODE=claude-opus-4-8              # Stage 4 — keep Opus, 32k token output

# Max output tokens per stage (raise if output gets cut off)
MAX_TOKENS_REQUIREMENTS=8000
MAX_TOKENS_DESIGN=8000
MAX_TOKENS_CODE=32000

# Thinking mode: "adaptive" or "disabled"
THINKING_REQUIREMENTS=adaptive
THINKING_DESIGN=adaptive
THINKING_CODE=adaptive
```

---

## Key engineering decisions

**XML file tags for code output** — The code generator emits `<file path="..." type="...">` tags instead of a JSON array. A single unescaped backtick or backslash in a 32k-token JSON array breaks the entire parse. XML tags have no escaping requirements for code content.

**4-strategy JSON extraction** — Stages 1 and 2 use a layered extractor: strip markdown fences → direct parse → bracket-count outermost object → bracket-count outermost array. The original greedy regex (`match(/\{[\s\S]*\}/)`) breaks whenever the model wraps output in any surrounding text.

**Model split by output complexity** — Sonnet handles structured JSON specs (≤8k tokens, deterministic schemas). Opus handles the 32k-token full app generation where both reasoning depth and output length matter.

**Async `exec` instead of `execSync`** — npm install takes ~30s. `execSync` would block the Node.js event loop and freeze all SSE writes during that window.

**Concurrent run guard** — The server returns `429` if a pipeline run is already active, preventing two runs from writing to the same output directory simultaneously.

**Path traversal sanitization** — Every generated file path is resolved and verified to remain inside the project's output directory before writing.

---

## Cost estimate per run

| Configuration | Approx. cost |
|---|---|
| Default (Sonnet stages 1-2, Opus stage 4) | $1.00 – $2.00 |
| All Sonnet | $0.30 – $0.60 |
| All Opus | $3.00 – $5.00 |

---

*[scaffold-ai](https://github.com/your-username/scaffold-ai) — multi-stage AI pipelines · LLM output parsing · Figma API · real-time SSE streaming*
