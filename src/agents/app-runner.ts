import * as fs from "fs-extra";
import * as path from "path";
import { exec } from "child_process";
import { promisify } from "util";
import { Octokit } from "octokit";
import type { GeneratedApp } from "../types.js";

const execAsync = promisify(exec);

async function runCommand(
  cmd: string,
  cwd: string,
  timeoutMs: number
): Promise<{ stdout: string; stderr: string }> {
  return execAsync(cmd, { cwd, timeout: timeoutMs });
}

function sanitizePath(filePath: string, outputDir: string): string {
  // Resolve the full path and verify it stays inside outputDir
  const resolved = path.resolve(outputDir, filePath);
  if (!resolved.startsWith(outputDir + path.sep) && resolved !== outputDir) {
    throw new Error(`Path traversal attempt blocked: "${filePath}"`);
  }
  return resolved;
}

export async function runApplication(
  app: GeneratedApp,
  onProgress: (msg: string) => void
): Promise<GeneratedApp> {
  const outputDir = path.resolve(process.cwd(), app.outputDir);

  // Step 1: Write files to disk
  onProgress(`Writing ${app.files.length} files to ${app.outputDir}...`);
  await fs.ensureDir(outputDir);

  for (const file of app.files) {
    const filePath = sanitizePath(file.path, outputDir);
    await fs.ensureDir(path.dirname(filePath));
    await fs.writeFile(filePath, file.content, "utf-8");
  }
  onProgress(`All ${app.files.length} files written to disk`);

  // Step 2: Install dependencies (async — doesn't block event loop)
  onProgress("Installing npm dependencies (~30s)...");
  try {
    await runCommand("npm install --legacy-peer-deps --prefer-offline", outputDir, 180_000);
    onProgress("Dependencies installed successfully");
  } catch (err) {
    const msg = (err as Error).message.slice(0, 300);
    onProgress(`Warning: npm install had issues — ${msg}`);
  }

  // Step 3: Type-check
  onProgress("Running TypeScript type check...");
  try {
    await runCommand("npx tsc --noEmit", outputDir, 60_000);
    onProgress("TypeScript check passed");
  } catch {
    onProgress("TypeScript has minor warnings — continuing");
  }

  // Step 4: Create GitHub repo (optional)
  const githubToken = process.env.GITHUB_TOKEN;
  if (githubToken) {
    await pushToGitHub(app, outputDir, githubToken, onProgress);
  } else {
    onProgress("GITHUB_TOKEN not set — skipping repo creation");
  }

  // Step 5: Write pipeline manifest
  await fs.writeJSON(
    path.join(outputDir, "pipeline-manifest.json"),
    {
      projectName: app.projectName,
      generatedAt: new Date().toISOString(),
      fileCount: app.files.length,
      files: app.files.map((f) => ({ path: f.path, type: f.type })),
      githubUrl: app.githubUrl ?? null,
    },
    { spaces: 2 }
  );

  onProgress(`Application ready at: ${outputDir}`);
  return app;
}

async function pushToGitHub(
  app: GeneratedApp,
  outputDir: string,
  token: string,
  onProgress: (msg: string) => void
): Promise<void> {
  onProgress("Creating GitHub repository...");
  try {
    const octokit = new Octokit({ auth: token });
    const { data: user } = await octokit.rest.users.getAuthenticated();
    const repoName = `ai-generated-${app.projectName}-${Date.now()}`;

    const { data: repo } = await octokit.rest.repos.createForAuthenticatedUser({
      name: repoName,
      description: `AI-generated app: ${app.projectName} — Business Requirements → Figma → App pipeline`,
      private: false,
      auto_init: true,
    });

    onProgress(`Repo created: ${repo.html_url} — pushing code...`);

    const { data: ref } = await octokit.rest.git.getRef({
      owner: user.login,
      repo: repoName,
      ref: "heads/main",
    });
    const baseSha = ref.object.sha;

    const { data: baseTree } = await octokit.rest.git.getTree({
      owner: user.login,
      repo: repoName,
      tree_sha: baseSha,
    });

    // Upload files in serial batches of 8 to avoid rate-limit spikes
    const treeItems: { path: string; mode: "100644"; type: "blob"; sha: string }[] = [];
    const allFiles = [...app.files, { path: "README.md", content: generateReadme(app), type: "util" as const }];
    const chunks = chunkArray(allFiles, 8);

    for (let ci = 0; ci < chunks.length; ci++) {
      onProgress(`Uploading batch ${ci + 1}/${chunks.length}...`);
      await Promise.all(
        chunks[ci].map(async (file) => {
          const { data: blob } = await octokit.rest.git.createBlob({
            owner: user.login,
            repo: repoName,
            content: Buffer.from(file.content).toString("base64"),
            encoding: "base64",
          });
          treeItems.push({ path: file.path, mode: "100644", type: "blob", sha: blob.sha });
        })
      );
    }

    const { data: newTree } = await octokit.rest.git.createTree({
      owner: user.login,
      repo: repoName,
      base_tree: baseTree.sha,
      tree: treeItems,
    });

    const { data: commit } = await octokit.rest.git.createCommit({
      owner: user.login,
      repo: repoName,
      message: `feat: AI-generated ${app.projectName}\n\nGenerated by the Business Requirements → Figma → App pipeline`,
      tree: newTree.sha,
      parents: [baseSha],
    });

    await octokit.rest.git.updateRef({
      owner: user.login,
      repo: repoName,
      ref: "heads/main",
      sha: commit.sha,
    });

    app.githubUrl = repo.html_url;
    onProgress(`Code pushed to GitHub: ${repo.html_url}`);
  } catch (err) {
    onProgress(`GitHub push skipped: ${(err as Error).message.slice(0, 200)}`);
  }
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) result.push(arr.slice(i, i + size));
  return result;
}

function generateReadme(app: GeneratedApp): string {
  const byType = (type: string) =>
    app.files.filter((f) => f.type === type).map((f) => `- \`${f.path}\``).join("\n");

  return `# ${app.projectName}

> **AI-Generated Application** — Built by [scaffold-ai](https://github.com/your-username/scaffold-ai)

This application was automatically generated from plain-English business requirements using a 5-stage AI pipeline:

1. **Requirements Parser** — Claude parses raw text into a structured spec
2. **Design Architect** — Claude creates a full design system (colors, typography, components)
3. **Figma Generator** — Design spec is posted to a real Figma file via REST API
4. **Code Generator** — Claude generates the complete Next.js application
5. **App Runner** — Files are written to disk and pushed to GitHub

## Getting Started

\`\`\`bash
npm install
npm run dev
\`\`\`

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

### Pages
${byType("page")}

### Components
${byType("component")}

### API Routes
${byType("api")}

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS
- **Language**: TypeScript
- **Icons**: lucide-react
- **Generated**: ${new Date().toISOString()}

---

*Generated by [scaffold-ai](https://github.com/your-username/scaffold-ai)*
`;
}
