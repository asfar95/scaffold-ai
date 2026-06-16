import type { GeneratedFile } from "../types.js";

const FILE_TAG = /<file\s+path="([^"]+)"\s+type="([^"]+)">([\s\S]*?)<\/file>/g;

/**
 * Parses XML-style file tags from the code generator output.
 * Much safer than JSON for large code output — no escaping needed.
 *
 * Expected format:
 *   <file path="app/page.tsx" type="page">
 *   ...file content...
 *   </file>
 */
export function extractFiles(text: string): GeneratedFile[] {
  const files: GeneratedFile[] = [];
  let match: RegExpExecArray | null;

  FILE_TAG.lastIndex = 0;
  while ((match = FILE_TAG.exec(text)) !== null) {
    const [, filePath, type, content] = match;
    files.push({
      path: filePath.trim(),
      type: type.trim() as GeneratedFile["type"],
      content: content.replace(/^\n/, "").replace(/\n$/, ""),
    });
  }

  if (files.length === 0) {
    throw new Error(
      `Code generator returned no <file> tags. ` +
      `Response started with: ${text.slice(0, 300)}`
    );
  }

  return files;
}
