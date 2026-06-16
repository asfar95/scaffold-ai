# scaffold-ai

> Write a paragraph. Get a Figma file and a complete Next.js app — automatically.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Claude Opus](https://img.shields.io/badge/Claude_Opus_4.8-Code_Gen-7C3AED?style=flat-square)](https://anthropic.com)
[![Claude Sonnet](https://img.shields.io/badge/Claude_Sonnet_4.6-Parsing-A855F7?style=flat-square)](https://anthropic.com)
[![Figma API](https://img.shields.io/badge/Figma_REST_API-Design-06B6D4?style=flat-square&logo=figma&logoColor=white)](https://www.figma.com/developers)
[![Next.js](https://img.shields.io/badge/Next.js_14-Generated-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)

---

## Architecture

```mermaid
flowchart TD
    classDef browser  fill:#1e293b,stroke:#334155,color:#94a3b8
    classDef claude   fill:#6d28d9,stroke:#5b21b6,color:#ffffff
    classDef figmabox fill:#0369a1,stroke:#075985,color:#ffffff
    classDef runner   fill:#065f46,stroke:#047857,color:#ffffff
    classDef artifact fill:#1c1917,stroke:#44403c,color:#a8a29e

    BROWSER(["🖥️  Browser\nrequirements input + live log"]):::browser

    subgraph SERVER["  scaffold-ai  ·  Express / TypeScript  "]
        direction TB
        S1["📋  Stage 1\nRequirements Parser\nclaude-sonnet-4-6"]:::claude
        S2["🎨  Stage 2\nDesign Architect\nclaude-sonnet-4-6"]:::claude
        S3["✏️  Stage 3\nFigma Generator\nFigma REST API"]:::figmabox
        S4["⚙️  Stage 4\nCode Generator\nclaude-opus-4-8"]:::claude
        S5["🚀  Stage 5\nApp Runner\nNode.js · Octokit"]:::runner

        S1 --> S2 --> S3 --> S4 --> S5
    end

    FIGMA(["🖌️  Figma File\ndesign spec + comments"]):::artifact
    APP(["📦  Next.js App\nTailwind · TypeScript"]):::artifact
    REPO(["🐙  GitHub Repo\nauto-created"]):::artifact

    BROWSER  -->|"POST /run-pipeline"| S1
    S5       -.->|"SSE  live events"| BROWSER
    S3       -->  FIGMA
    S5       -->  APP
    S5       -.-> REPO
```

---

## How it works

You write a paragraph of business requirements. The pipeline runs 5 sequential AI stages and produces a real Figma design file and a complete, runnable Next.js application.

| Stage | What it does | Model / Tool |
|---|---|---|
| **1 · Requirements Parser** | Extracts pages, features, data models, user flows from raw text | Claude Sonnet 4.6 |
| **2 · Design Architect** | Creates color palette, typography system, component library | Claude Sonnet 4.6 |
| **3 · Figma Generator** | Posts full design spec as structured comments to a real Figma file | Figma REST API |
| **4 · Code Generator** | Generates every page, component, API route, and util file | Claude Opus 4.8 |
| **5 · App Runner** | Writes files to disk, runs `npm install`, creates GitHub repo | Node.js + Octokit |

All stages stream live progress to the browser via **Server-Sent Events**.

---

## Project structure

```
scaffold-ai/
├── src/
│   ├── agents/
│   │   ├── requirements-parser.ts   # Stage 1
│   │   ├── design-architect.ts      # Stage 2
│   │   ├── figma-generator.ts       # Stage 3
│   │   ├── code-generator.ts        # Stage 4
│   │   └── app-runner.ts            # Stage 5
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
└── .env.example
```

---

## Setup

### 1 — Clone and install

```bash
git clone https://github.com/asfar95/scaffold-ai
cd scaffold-ai
npm install
cp .env.example .env
```

### 2 — Get your API keys

**Anthropic** (required)
```
anthropic.com → API Keys → Create key
```

**Figma** (required — free account, no Dev seat needed)
```
1. figma.com → profile icon → Settings → Security → Generate new token
2. Create a blank design file → copy the key from its URL:
   figma.com/design/THIS_IS_THE_KEY/File-Name
```

**GitHub** (optional — enables auto repo creation after code generation)
```
github.com → Settings → Developer settings → Personal access tokens → Fine-grained
Scopes needed: Contents (read + write), Metadata (read)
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

All model settings live in `.env` — no code changes needed:

```env
MODEL_REQUIREMENTS=claude-sonnet-4-6   # Stage 1
MODEL_DESIGN=claude-sonnet-4-6          # Stage 2
MODEL_CODE=claude-opus-4-8              # Stage 4 — keep Opus for 32k output

MAX_TOKENS_REQUIREMENTS=8000
MAX_TOKENS_DESIGN=8000
MAX_TOKENS_CODE=32000

THINKING_REQUIREMENTS=adaptive
THINKING_DESIGN=adaptive
THINKING_CODE=adaptive
```

---

## Key engineering decisions

**XML file tags for code output** — The code generator emits `<file path="..." type="...">` tags instead of a JSON array. A single unescaped backtick or backslash in 32k tokens of JSON breaks the entire parse. XML tags have no escaping requirements for code content.

**4-strategy JSON extraction** — Stages 1 and 2 use a layered extractor: strip markdown fences → direct parse → bracket-count outermost object → bracket-count outermost array. Safer than a greedy regex which breaks whenever the model adds surrounding text.

**Model split by output size** — Sonnet handles structured JSON specs (≤8k tokens). Opus handles the 32k-token full app generation where both reasoning depth and output length matter.

**Async `exec` over `execSync`** — npm install takes ~30s. `execSync` blocks the Node.js event loop and freezes all SSE writes during that window.

**Concurrent run guard** — Returns `429` if a pipeline is already running, preventing two runs from writing to the same output directory simultaneously.

---

## Cost per run

| Configuration | Approx. cost |
|---|---|
| Default — Sonnet (1-2) + Opus (4) | $1.00 – $2.00 |
| All Sonnet | $0.30 – $0.60 |
| All Opus | $3.00 – $5.00 |

---

*[scaffold-ai](https://github.com/asfar95/scaffold-ai) — multi-stage AI pipelines · LLM output parsing · Figma API · real-time SSE streaming*
