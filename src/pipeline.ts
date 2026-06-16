import type { Response } from "express";
import { parseRequirements } from "./agents/requirements-parser.js";
import { createDesignSpec } from "./agents/design-architect.js";
import { generateFigmaFile } from "./agents/figma-generator.js";
import { generateApplication } from "./agents/code-generator.js";
import { runApplication } from "./agents/app-runner.js";
import type { PipelineEvent, PipelineResult } from "./types.js";

export async function runPipeline(rawRequirements: string, res: Response): Promise<void> {
  const startTime = Date.now();
  let currentStage = 0;
  let currentStageName = "Initializing";

  function emit(event: Omit<PipelineEvent, "timestamp">) {
    const payload: PipelineEvent = { ...event, timestamp: new Date().toISOString() };
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }

  function stageProgress(stage: number, stageName: string, msg: string) {
    currentStage = stage;
    currentStageName = stageName;
    emit({ stage, stageName, status: "running", message: msg });
  }

  try {
    // ── Stage 1: Parse Requirements ──────────────────────────────────────
    emit({ stage: 1, stageName: "Requirements Parser", status: "starting", message: "Analyzing your business requirements..." });

    const requirements = await parseRequirements(
      rawRequirements,
      (msg) => stageProgress(1, "Requirements Parser", msg)
    );

    emit({
      stage: 1,
      stageName: "Requirements Parser",
      status: "complete",
      message: `Parsed "${requirements.projectName}" — ${requirements.pages.length} pages, ${requirements.coreFeatures.length} features`,
      data: {
        projectName: requirements.projectName,
        pages: requirements.pages.map((p) => p.name),
        features: requirements.coreFeatures.map((f) => f.name),
        tone: requirements.tone,
        colorTheme: requirements.colorTheme,
      },
    });

    // ── Stage 2: Design Architecture ─────────────────────────────────────
    emit({ stage: 2, stageName: "Design Architect", status: "starting", message: "Creating design system..." });

    const design = await createDesignSpec(
      requirements,
      (msg) => stageProgress(2, "Design Architect", msg)
    );

    emit({
      stage: 2,
      stageName: "Design Architect",
      status: "complete",
      message: `Design ready — ${design.components.length} components, primary ${design.colorPalette.primary}`,
      data: {
        colors: design.colorPalette,
        fonts: { body: design.typography.fontFamily, heading: design.typography.headingFamily },
        componentCount: design.components.length,
        components: design.components.map((c) => c.name),
      },
    });

    // ── Stage 3: Figma File ───────────────────────────────────────────────
    emit({ stage: 3, stageName: "Figma Generator", status: "starting", message: "Posting design spec to Figma file..." });

    const figma = await generateFigmaFile(
      requirements,
      design,
      (msg) => stageProgress(3, "Figma Generator", msg)
    );

    emit({
      stage: 3,
      stageName: "Figma Generator",
      status: "complete",
      message: `Figma file populated: ${figma.fileUrl}`,
      data: {
        fileKey: figma.fileKey,
        fileUrl: figma.fileUrl,
      },
    });

    // ── Stage 4: Code Generation ──────────────────────────────────────────
    emit({ stage: 4, stageName: "Code Generator", status: "starting", message: "Generating complete Next.js application..." });

    const app = await generateApplication(
      requirements,
      design,
      figma,
      (msg) => stageProgress(4, "Code Generator", msg)
    );

    emit({
      stage: 4,
      stageName: "Code Generator",
      status: "complete",
      message: `Generated ${app.files.length} files for ${app.projectName}`,
      data: {
        fileCount: app.files.length,
        breakdown: {
          pages: app.files.filter((f) => f.type === "page").length,
          components: app.files.filter((f) => f.type === "component").length,
          api: app.files.filter((f) => f.type === "api").length,
          config: app.files.filter((f) => f.type === "config").length,
          util: app.files.filter((f) => f.type === "util").length,
        },
      },
    });

    // ── Stage 5: App Runner ───────────────────────────────────────────────
    emit({ stage: 5, stageName: "App Runner", status: "starting", message: "Writing files, installing deps, creating GitHub repo..." });

    const finalApp = await runApplication(
      app,
      (msg) => stageProgress(5, "App Runner", msg)
    );

    emit({
      stage: 5,
      stageName: "App Runner",
      status: "complete",
      message: finalApp.githubUrl
        ? `Pushed to GitHub: ${finalApp.githubUrl}`
        : `Files ready at: ${finalApp.outputDir}`,
      data: {
        outputDir: finalApp.outputDir,
        githubUrl: finalApp.githubUrl ?? null,
        runCommand: `cd ${finalApp.outputDir} && npm run dev`,
      },
    });

    // ── Done ──────────────────────────────────────────────────────────────
    const totalDuration = Math.round((Date.now() - startTime) / 1000);
    const result: PipelineResult = { requirements, design, figma, app: finalApp, totalDuration };

    emit({
      stage: 0,
      stageName: "Pipeline Complete",
      status: "complete",
      message: `Pipeline finished in ${totalDuration}s — ${finalApp.githubUrl ?? finalApp.outputDir}`,
      data: result,
    });
  } catch (err) {
    const error = err as Error;
    emit({
      stage: 0,
      stageName: "Pipeline Error",
      status: "error",
      message: `Stage ${currentStage} (${currentStageName}) failed: ${error.message}`,
      data: { stage: currentStage, stageName: currentStageName, stack: error.stack },
    });
  } finally {
    res.end();
  }
}
