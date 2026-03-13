interface ParsedFile {
  path: string;
  content: string;
}

const ROOT_FILE_EXTENSIONS = new Set([".json", ".yml", ".yaml", ".toml", ".lock", ".md", ".env", ".gitignore"]);
const ROOT_PREFIXES = ["src/", "public/", "lib/", "assets/", "styles/", "tests/", "test/", "__tests__/"];

function normalizePath(rawPath: string): string {
  let p = rawPath.trim();
  p = p.replace(/^\.\//, "");
  p = p.replace(/^\/+/, "");
  p = p.replace(/\\/g, "/");
  p = p.replace(/\/+/g, "/");

  if (ROOT_PREFIXES.some(prefix => p.startsWith(prefix))) {
    return p;
  }

  const ext = p.includes(".") ? p.slice(p.lastIndexOf(".")) : "";
  const isRootFile = !p.includes("/") && (ROOT_FILE_EXTENSIONS.has(ext) || p.startsWith("."));
  if (isRootFile) {
    return p;
  }

  if (!p.includes("/")) {
    return "src/" + p;
  }

  return "src/" + p;
}

function stripMarkdownFences(content: string): string {
  return content
    .replace(/^```(?:jsx?|javascript|typescript|tsx|ts)?\s*\n?/gm, "")
    .replace(/\n?```\s*$/gm, "")
    .trim();
}

export function parseMultiFileCode(code: string): ParsedFile[] {
  const bracketPattern = /\[FILE:\s*(.+?)\]/g;
  const bracketMatches = Array.from(code.matchAll(bracketPattern));

  if (bracketMatches.length > 0) {
    return parseBracketFormat(code, bracketMatches);
  }

  const commentPattern = /\/\/\s*FILE:\s*(.+?)[\n\r]([\s\S]*?)\/\/\s*END FILE/g;
  const commentMatches = Array.from(code.matchAll(commentPattern));

  if (commentMatches.length > 0) {
    return parseCommentFormat(commentMatches);
  }

  return [];
}

function parseBracketFormat(code: string, matches: RegExpMatchArray[]): ParsedFile[] {
  const seen = new Map<string, number>();
  const files: ParsedFile[] = [];

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const rawPath = match[1].trim();
    if (!rawPath) continue;

    const path = normalizePath(rawPath);
    const startIndex = (match.index ?? 0) + match[0].length;
    const endIndex = matches[i + 1]?.index ?? code.length;
    let content = code.slice(startIndex, endIndex).trim();
    content = stripMarkdownFences(content);

    if (!content) continue;

    const prevIndex = seen.get(path);
    if (prevIndex !== undefined) {
      files[prevIndex] = { path, content };
    } else {
      seen.set(path, files.length);
      files.push({ path, content });
    }
  }

  return files;
}

function parseCommentFormat(matches: RegExpMatchArray[]): ParsedFile[] {
  const seen = new Map<string, number>();
  const files: ParsedFile[] = [];

  for (const match of matches) {
    const rawPath = match[1].trim();
    if (!rawPath) continue;

    const path = normalizePath(rawPath);
    let content = match[2].trim();
    content = stripMarkdownFences(content);

    if (!content) continue;

    const prevIndex = seen.get(path);
    if (prevIndex !== undefined) {
      files[prevIndex] = { path, content };
    } else {
      seen.set(path, files.length);
      files.push({ path, content });
    }
  }

  return files;
}

export function hasMultiFileMarkers(code: string): boolean {
  return /\[FILE:\s*.+?\]/.test(code) || (/\/\/\s*FILE:\s*.+/.test(code) && /\/\/\s*END FILE/.test(code));
}

export function mergeFileChanges(
  existingFiles: ParsedFile[],
  changedFiles: ParsedFile[]
): ParsedFile[] {
  const merged = new Map<string, string>();

  for (const f of existingFiles) {
    merged.set(f.path, f.content);
  }

  for (const f of changedFiles) {
    merged.set(f.path, f.content);
  }

  return Array.from(merged.entries()).map(([path, content]) => ({ path, content }));
}
