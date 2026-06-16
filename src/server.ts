import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import * as fs from "fs-extra";
import { config } from "./config.js";
import { runPipeline } from "./pipeline.js";

// ── Startup validation ─────────────────────────────────────────────────────
const REQUIRED_ENV = ["ANTHROPIC_API_KEY", "FIGMA_ACCESS_TOKEN", "FIGMA_FILE_KEY"] as const;
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.error(`\n❌ Missing required environment variables:\n${missing.map((k) => `   ${k}`).join("\n")}`);
  console.error(`\n   Copy .env.example to .env and fill in the values.\n`);
  process.exit(1);
}

// ── App setup ──────────────────────────────────────────────────────────────
const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(process.cwd(), "public")));

// ── Concurrent run guard ───────────────────────────────────────────────────
let pipelineRunning = false;

// ── Routes ─────────────────────────────────────────────────────────────────
app.post("/run-pipeline", async (req, res) => {
  const { requirements } = req.body as { requirements?: unknown };

  if (typeof requirements !== "string" || requirements.trim().length < 20) {
    res.status(400).json({ error: "requirements must be a string of at least 20 characters" });
    return;
  }

  if (pipelineRunning) {
    res.status(429).json({ error: "A pipeline run is already in progress. Please wait for it to finish." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 15_000);
  pipelineRunning = true;

  try {
    await runPipeline(requirements.trim(), res);
  } finally {
    clearInterval(heartbeat);
    pipelineRunning = false;
  }
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    pipelineRunning,
    models: config.models,
    env: {
      anthropic: !!process.env.ANTHROPIC_API_KEY,
      figma: !!process.env.FIGMA_ACCESS_TOKEN,
      figmaFileKey: !!process.env.FIGMA_FILE_KEY,
      github: !!process.env.GITHUB_TOKEN,
    },
  });
});

app.get("/projects", async (_req, res) => {
  const generatedDir = path.join(process.cwd(), "generated");
  try {
    const dirs = await fs.readdir(generatedDir);
    const projects = await Promise.all(
      dirs.map(async (dir) => {
        try {
          return await fs.readJSON(path.join(generatedDir, dir, "pipeline-manifest.json"));
        } catch {
          return { projectName: dir, generatedAt: null };
        }
      })
    );
    res.json({ projects: projects.filter(Boolean) });
  } catch {
    res.json({ projects: [] });
  }
});

// ── Start ──────────────────────────────────────────────────────────────────
app.listen(config.server.port, () => {
  console.log(`\n  scaffold-ai — Requirements → Figma → App`);
  console.log(`  ─────────────────────────────────────────`);
  console.log(`  Server  http://localhost:${config.server.port}`);
  console.log(`  UI      http://localhost:${config.server.port}/index.html`);
  console.log(`  Health  http://localhost:${config.server.port}/health\n`);
  console.log(`  Models:`);
  console.log(`    Stage 1-2  ${config.models.requirementsParser}`);
  console.log(`    Stage 4    ${config.models.codeGenerator}`);
  console.log(`\n  Env:`);
  console.log(`    Anthropic  ✓`);
  console.log(`    Figma      ✓`);
  console.log(`    GitHub     ${process.env.GITHUB_TOKEN ? "✓" : "not set (optional)"}\n`);
});

export default app;
