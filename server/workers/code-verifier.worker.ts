import { getErrorMessage } from "../lib/errors";
import { parentPort } from "worker_threads";

interface FileInput {
  path: string;
  content: string;
}

interface VerificationResult {
  passed: boolean;
  fileCount: number;
  errors: Array<{ file: string; line?: number; message: string }>;
  warnings: Array<{ file: string; message: string }>;
}

function checkJavaScript(
  path: string,
  content: string,
  errors: Array<{ file: string; line?: number; message: string }>,
  warnings: Array<{ file: string; message: string }>
): void {
  let braceCount = 0;
  let parenCount = 0;
  let bracketCount = 0;
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const stripped = line.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '""');
    for (const ch of stripped) {
      if (ch === "{") braceCount++;
      if (ch === "}") braceCount--;
      if (ch === "(") parenCount++;
      if (ch === ")") parenCount--;
      if (ch === "[") bracketCount++;
      if (ch === "]") bracketCount--;
    }
  }
  if (braceCount !== 0) errors.push({ file: path, message: `Unmatched braces (balance: ${braceCount})` });
  if (parenCount !== 0) errors.push({ file: path, message: `Unmatched parentheses (balance: ${parenCount})` });
  if (bracketCount !== 0) errors.push({ file: path, message: `Unmatched brackets (balance: ${bracketCount})` });

  const consoleLogCount = (content.match(/console\.log/g) || []).length;
  if (consoleLogCount > 3) {
    warnings.push({ file: path, message: `${consoleLogCount} console.log statements found` });
  }

  const todoCount = (content.match(/TODO|FIXME|HACK|XXX/gi) || []).length;
  if (todoCount > 0) {
    warnings.push({ file: path, message: `${todoCount} TODO/FIXME comments found` });
  }
}

function checkJSON(
  path: string,
  content: string,
  errors: Array<{ file: string; line?: number; message: string }>
): void {
  try {
    JSON.parse(content);
  } catch (err) {
    errors.push({ file: path, message: `Invalid JSON: ${getErrorMessage(err)}` });
  }
}

function verify(files: FileInput[]): VerificationResult {
  const errors: Array<{ file: string; line?: number; message: string }> = [];
  const warnings: Array<{ file: string; message: string }> = [];

  for (const file of files) {
    if (
      file.path.endsWith(".ts") ||
      file.path.endsWith(".tsx") ||
      file.path.endsWith(".js") ||
      file.path.endsWith(".jsx")
    ) {
      checkJavaScript(file.path, file.content, errors, warnings);
    }
    if (file.path.endsWith(".json")) {
      checkJSON(file.path, file.content, errors);
    }
    if (!file.content.trim()) {
      warnings.push({ file: file.path, message: "File is empty" });
    }
  }

  return {
    passed: errors.length === 0,
    fileCount: files.length,
    errors,
    warnings,
  };
}

parentPort?.on("message", (data: { files: FileInput[] }) => {
  try {
    const result = verify(data.files);
    parentPort?.postMessage({ success: true, result });
  } catch (error) {
    parentPort?.postMessage({ success: false, error: getErrorMessage(error) });
  }
});
