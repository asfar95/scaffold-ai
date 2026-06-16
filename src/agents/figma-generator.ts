import axios from "axios";
import type { AxiosError } from "axios";
import * as fs from "fs-extra";
import * as path from "path";
import type { ParsedRequirements, DesignSpec, FigmaResult } from "../types.js";

const FIGMA_API = "https://api.figma.com/v1";

interface FigmaUser {
  id: string;
  handle: string;
  email: string;
}

async function getMe(token: string): Promise<FigmaUser> {
  const res = await axios.get<FigmaUser>(`${FIGMA_API}/me`, {
    headers: { "X-Figma-Token": token },
  });
  return res.data;
}

async function postComment(
  token: string,
  fileKey: string,
  message: string
): Promise<string> {
  const res = await axios.post(
    `${FIGMA_API}/files/${fileKey}/comments`,
    { message },
    { headers: { "X-Figma-Token": token, "Content-Type": "application/json" } }
  );
  return res.data.id as string;
}

function buildColorBlock(palette: DesignSpec["colorPalette"]): string {
  return Object.entries(palette)
    .map(([name, hex]) => `  ${name.padEnd(18)} ${hex}`)
    .join("\n");
}

function buildTypographyBlock(typo: DesignSpec["typography"]): string {
  return [
    `  Body font    : ${typo.fontFamily}`,
    `  Heading font : ${typo.headingFamily}`,
    `  Sizes (px)   : ${Object.entries(typo.sizes).map(([k, v]) => `${k}:${v}`).join("  ")}`,
    `  Weights      : ${Object.entries(typo.weights).map(([k, v]) => `${k}:${v}`).join("  ")}`,
  ].join("\n");
}

function buildComponentBlock(components: DesignSpec["components"]): string {
  return components
    .map(
      (c, i) =>
        `  ${String(i + 1).padStart(2)}. ${c.name.padEnd(20)} [${c.type}]\n` +
        `      ${c.description}\n` +
        `      Variants: ${c.variants.join(", ")}`
    )
    .join("\n\n");
}

function buildPagesBlock(pages: ParsedRequirements["pages"]): string {
  return pages
    .map(
      (p) =>
        `  ${p.route.padEnd(22)} ${p.name}${p.isAuthRequired ? " 🔒" : ""}\n` +
        `      ${p.description}`
    )
    .join("\n\n");
}

function buildFeaturesBlock(features: ParsedRequirements["coreFeatures"]): string {
  return features
    .map(
      (f) =>
        `  [${f.priority}] ${f.name}\n` +
        `      ${f.description}`
    )
    .join("\n\n");
}

export async function generateFigmaFile(
  requirements: ParsedRequirements,
  design: DesignSpec,
  onProgress: (msg: string) => void
): Promise<FigmaResult> {
  const token = process.env.FIGMA_ACCESS_TOKEN;
  if (!token) throw new Error("FIGMA_ACCESS_TOKEN is not set in .env");

  const fileKey = process.env.FIGMA_FILE_KEY;
  if (!fileKey) throw new Error("FIGMA_FILE_KEY is not set in .env — see setup instructions");

  // Step 1: Validate token
  onProgress("Validating Figma token...");
  let user: FigmaUser;
  try {
    user = await getMe(token);
    onProgress(`Authenticated as @${user.handle} (${user.email})`);
  } catch (err) {
    const e = err as AxiosError;
    const status = e.response?.status;
    if (status === 403 || status === 401) {
      throw new Error("Figma token invalid or expired — regenerate at figma.com → Settings → Security");
    }
    throw new Error(`Figma auth failed: ${e.message}`);
  }

  // Step 2: Verify file access
  onProgress(`Accessing Figma file ${fileKey}...`);
  try {
    const fileRes = await axios.get(`${FIGMA_API}/files/${fileKey}?depth=1`, {
      headers: { "X-Figma-Token": token },
    });
    onProgress(`Connected to file: "${fileRes.data.name}"`);
  } catch (err) {
    const e = err as AxiosError;
    if (e.response?.status === 404) {
      throw new Error(`Figma file not found: ${fileKey} — check FIGMA_FILE_KEY in .env`);
    }
    throw new Error(`Cannot access Figma file: ${e.message}`);
  }

  const frameIds: Record<string, string> = {};
  const componentIds: Record<string, string> = {};

  // Step 3: Post design spec as structured comments
  onProgress("Posting design specification to Figma file...");

  const timestamp = new Date().toISOString();
  const separator = "─".repeat(60);

  // Comment 1: Overview header
  const overviewComment = [
    `🤖 AI-GENERATED DESIGN SPECIFICATION`,
    `Generated: ${timestamp}`,
    `Project: ${requirements.projectName}`,
    separator,
    requirements.description,
    ``,
    `Target Users: ${requirements.targetUsers.join(", ")}`,
    `Tone: ${requirements.tone}  |  Theme: ${requirements.colorTheme}`,
    `Pages: ${requirements.pages.length}  |  Features: ${requirements.coreFeatures.length}  |  Components: ${design.components.length}`,
    separator,
    `⚠️  This file was populated by the Business Requirements → Figma → App pipeline.`,
    `    Use the color palette and typography below as your design tokens.`,
  ].join("\n");

  const c1 = await postComment(token, fileKey, overviewComment);
  onProgress("Posted: Project overview");

  // Comment 2: Color palette
  const colorComment = [
    `🎨 COLOR PALETTE`,
    separator,
    buildColorBlock(design.colorPalette),
    ``,
    `Border Radius: ${design.borderRadius}`,
    `Shadows:`,
    design.shadows.map((s) => `  ${s}`).join("\n"),
  ].join("\n");

  const c2 = await postComment(token, fileKey, colorComment);
  onProgress("Posted: Color palette");

  // Comment 3: Typography
  const typoComment = [
    `🔤 TYPOGRAPHY SYSTEM`,
    separator,
    buildTypographyBlock(design.typography),
    ``,
    `Import from Google Fonts:`,
    `  https://fonts.google.com/specimen/${design.typography.headingFamily.replace(/ /g, "+")}`,
    `  https://fonts.google.com/specimen/${design.typography.fontFamily.replace(/ /g, "+")}`,
  ].join("\n");

  await postComment(token, fileKey, typoComment);
  onProgress("Posted: Typography system");

  // Comment 4: Components
  const compComment = [
    `🧩 COMPONENT LIBRARY (${design.components.length} components)`,
    separator,
    buildComponentBlock(design.components),
  ].join("\n");

  await postComment(token, fileKey, compComment);
  onProgress(`Posted: ${design.components.length} components`);
  design.components.forEach((c, i) => {
    componentIds[c.name] = `comment-comp-${i}`;
  });

  // Comment 5: Pages & routes
  const pagesComment = [
    `📄 PAGES & ROUTES (${requirements.pages.length} pages)`,
    separator,
    buildPagesBlock(requirements.pages),
  ].join("\n");

  await postComment(token, fileKey, pagesComment);
  onProgress("Posted: Page routes");
  requirements.pages.forEach((p, i) => {
    frameIds[p.name] = `comment-page-${i}`;
  });

  // Comment 6: Features
  const featuresComment = [
    `⚡ CORE FEATURES`,
    separator,
    buildFeaturesBlock(requirements.coreFeatures),
  ].join("\n");

  await postComment(token, fileKey, featuresComment);
  onProgress("Posted: Core features");

  // Step 4: Save full spec JSON locally alongside the generated app
  const specDir = path.resolve(process.cwd(), `generated/${requirements.projectName}`);
  await fs.ensureDir(specDir);
  const specPath = path.join(specDir, "design-spec.json");
  await fs.writeJSON(
    specPath,
    {
      meta: {
        project: requirements.projectName,
        generatedAt: timestamp,
        figmaFileKey: fileKey,
        figmaFileUrl: `https://www.figma.com/file/${fileKey}`,
        figmaUser: user.handle,
        commentIds: { overview: c1, colorPalette: c2 },
      },
      requirements,
      design,
    },
    { spaces: 2 }
  );
  onProgress(`Design spec saved: generated/${requirements.projectName}/design-spec.json`);

  const fileUrl = `https://www.figma.com/file/${fileKey}`;
  onProgress(`Figma complete — ${design.components.length} components + ${requirements.pages.length} pages documented at ${fileUrl}`);

  return { fileKey, fileUrl, frameIds, componentIds };
}
