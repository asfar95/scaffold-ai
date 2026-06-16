/**
 * Robust JSON extraction from LLM output.
 * Tries multiple strategies in order before giving up.
 */

function extractByBracketCounting(text: string, open: string, close: string): string | null {
  const start = text.indexOf(open);
  if (start === -1) return null;

  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

export function extractJSON(text: string): unknown {
  // Strategy 1: strip markdown code fences then parse
  const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // fall through
    }
  }

  // Strategy 2: try parsing the whole text directly
  try {
    return JSON.parse(text.trim());
  } catch {
    // fall through
  }

  // Strategy 3: bracket-count to find the outermost object
  const obj = extractByBracketCounting(text, "{", "}");
  if (obj) {
    try {
      return JSON.parse(obj);
    } catch {
      // fall through
    }
  }

  // Strategy 4: bracket-count to find the outermost array
  const arr = extractByBracketCounting(text, "[", "]");
  if (arr) {
    try {
      return JSON.parse(arr);
    } catch {
      // fall through
    }
  }

  throw new Error(
    `Could not extract valid JSON from model response. ` +
    `Response started with: ${text.slice(0, 200)}`
  );
}
