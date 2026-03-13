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

export interface ImportGraphResult {
  valid: boolean;
  missingImports: Array<{ from: string; importing: string }>;
  entryFile: string | null;
}

const CODE_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js"];

function resolveImportPath(importPath: string, fromFile: string, fileSet: Set<string>): string | null {
  if (!importPath.startsWith("./") && !importPath.startsWith("../")) {
    return null;
  }

  const fromDir = fromFile.substring(0, fromFile.lastIndexOf("/") + 1) || "";
  const parts = (fromDir + importPath).split("/").filter(Boolean);
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === "..") resolved.pop();
    else if (part !== ".") resolved.push(part);
  }
  const base = resolved.join("/");

  if (fileSet.has(base)) return base;
  for (const ext of CODE_EXTENSIONS) {
    if (fileSet.has(base + ext)) return base + ext;
  }
  for (const ext of CODE_EXTENSIONS) {
    if (fileSet.has(base + "/index" + ext)) return base + "/index" + ext;
  }
  return null;
}

function extractImports(content: string): string[] {
  const imports: string[] = [];
  const importRegex = /(?:import\s+(?:[\s\S]*?)\s+from\s+['"](.+?)['"]|require\s*\(\s*['"](.+?)['"]\s*\))/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const importPath = match[1] || match[2];
    if (importPath && (importPath.startsWith("./") || importPath.startsWith("../"))) {
      imports.push(importPath);
    }
  }
  return imports;
}

export function findEntryFile(files: ParsedFile[]): string | null {
  const entryPriority = [
    "src/App.tsx", "src/App.ts", "src/App.jsx", "src/App.js",
    "src/index.tsx", "src/index.ts", "src/index.jsx", "src/index.js",
    "App.tsx", "App.ts", "App.jsx", "App.js",
    "index.tsx", "index.ts", "index.jsx", "index.js",
  ];
  const pathSet = new Set(files.map(f => f.path));
  for (const entry of entryPriority) {
    if (pathSet.has(entry)) return entry;
  }
  const firstCode = files.find(f => CODE_EXTENSIONS.some(ext => f.path.endsWith(ext)));
  return firstCode?.path ?? null;
}

export function validateImportGraph(files: ParsedFile[]): ImportGraphResult {
  const fileSet = new Set(files.map(f => f.path));
  const entryFile = findEntryFile(files);
  const missingImports: Array<{ from: string; importing: string }> = [];

  for (const file of files) {
    if (!CODE_EXTENSIONS.some(ext => file.path.endsWith(ext))) continue;

    const imports = extractImports(file.content);
    for (const imp of imports) {
      const resolved = resolveImportPath(imp, file.path, fileSet);
      if (!resolved) {
        missingImports.push({ from: file.path, importing: imp });
      }
    }
  }

  return {
    valid: missingImports.length === 0,
    missingImports,
    entryFile,
  };
}
