import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";

interface StructuredComponentSchema {
  componentName: string;
  stateVariables: Array<{
    name: string;
    initialValue: string;
    type: string;
  }>;
  effectHooks: Array<{
    dependencies: string[];
    body: string;
  }>;
  helperFunctions: Array<{
    name: string;
    params: string;
    body: string;
  }>;
  eventHandlers: Array<{
    name: string;
    params: string;
    body: string;
  }>;
  jsxBody: string;
  styles: Record<string, Record<string, string>>;
}

interface AssemblyResult {
  code: string;
  valid: boolean;
  warnings: string[];
}

export class StructuredCodeGenerationService extends BaseService {
  private static instance: StructuredCodeGenerationService;

  private constructor() {
    super("StructuredCodeGenerationService");
  }

  static getInstance(): StructuredCodeGenerationService {
    if (!StructuredCodeGenerationService.instance) {
      StructuredCodeGenerationService.instance = new StructuredCodeGenerationService();
    }
    return StructuredCodeGenerationService.instance;
  }

  destroy(): void {
    this.log("Destroying StructuredCodeGenerationService");
  }

  getStructuredPrompt(userPrompt: string): string {
    return `You are a React component generator. Given the user's request, you MUST respond with a JSON object matching this exact schema. Do NOT include any text before or after the JSON.

{
  "componentName": "App",
  "stateVariables": [
    { "name": "variableName", "initialValue": "defaultValue", "type": "string|number|boolean|array|object" }
  ],
  "effectHooks": [
    { "dependencies": ["dep1"], "body": "// effect code here" }
  ],
  "helperFunctions": [
    { "name": "funcName", "params": "param1, param2", "body": "// function body" }
  ],
  "eventHandlers": [
    { "name": "handleClick", "params": "e", "body": "// handler body" }
  ],
  "jsxBody": "<div>...</div>",
  "styles": {
    "container": { "padding": "20px", "maxWidth": "800px" }
  }
}

RULES:
1. "componentName" should always be "App".
2. "stateVariables" is an array of state declarations. Each entry becomes a useState call.
   - "type" must be one of: "string", "number", "boolean", "array", "object".
   - "initialValue" is the raw JS expression for the initial value (e.g. "0", '""', "[]", "{}","false").
3. "effectHooks" is an array of useEffect hooks. "dependencies" is the dependency array. "body" is the code inside the effect.
4. "helperFunctions" are utility functions defined inside the component before the return statement.
5. "eventHandlers" are event handler functions defined inside the component.
6. "jsxBody" is the JSX returned by the component. Do NOT include the surrounding return() or function wrapper — just the JSX tree starting with a single root element.
7. "styles" is a map of style object names to CSS-in-JS style objects. Reference them in JSX as style={styles.container} etc.
8. Use hooks directly: useState, useEffect, useRef, useCallback, useMemo — NOT React.useState etc.
9. Do NOT include import statements in any code body. All React hooks and ReactDOM are globally available.
10. All string values in JSON must be properly escaped. Use \\n for newlines, \\" for quotes inside strings.
11. Keep function bodies as single-line strings where possible, or use \\n for line breaks.

EXAMPLE — A counter app:
{
  "componentName": "App",
  "stateVariables": [
    { "name": "count", "initialValue": "0", "type": "number" }
  ],
  "effectHooks": [
    { "dependencies": ["count"], "body": "document.title = 'Count: ' + count;" }
  ],
  "helperFunctions": [],
  "eventHandlers": [
    { "name": "handleIncrement", "params": "", "body": "setCount(c => c + 1);" },
    { "name": "handleDecrement", "params": "", "body": "setCount(c => c - 1);" }
  ],
  "jsxBody": "<div style={styles.container}><h1>Counter: {count}</h1><button onClick={handleIncrement} style={styles.button}>+</button><button onClick={handleDecrement} style={styles.button}>-</button></div>",
  "styles": {
    "container": { "textAlign": "center", "padding": "40px", "fontFamily": "sans-serif" },
    "button": { "fontSize": "24px", "margin": "0 10px", "padding": "10px 20px", "cursor": "pointer" }
  }
}

USER REQUEST: ${userPrompt}

Respond with ONLY the JSON object. No markdown fences, no explanation, no extra text.`;
  }

  parseStructuredOutput(llmOutput: string): StructuredComponentSchema | null {
    if (!llmOutput || llmOutput.trim().length === 0) {
      this.logWarn("Empty LLM output for structured parsing");
      return null;
    }

    let jsonStr = llmOutput.trim();

    const fenceMatch = jsonStr.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
    if (fenceMatch) {
      jsonStr = fenceMatch[1].trim();
    }

    const firstBrace = jsonStr.indexOf("{");
    const lastBrace = jsonStr.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
    }

    try {
      const parsed = JSON.parse(jsonStr);
      return this.validateSchema(parsed);
    } catch (e1) {
      this.logWarn("Initial JSON parse failed, attempting repair", { error: String(e1) });
    }

    try {
      const repaired = jsonStr
        .replace(/,\s*}/g, "}")
        .replace(/,\s*]/g, "]")
        .replace(/'/g, '"')
        .replace(/(\w+)\s*:/g, '"$1":')
        .replace(/""+/g, '"');
      const parsed = JSON.parse(repaired);
      return this.validateSchema(parsed);
    } catch (e2) {
      this.logWarn("Repaired JSON parse also failed", { error: String(e2) });
    }

    try {
      const componentNameMatch = jsonStr.match(/"componentName"\s*:\s*"([^"]+)"/);
      const jsxBodyMatch = jsonStr.match(/"jsxBody"\s*:\s*"((?:[^"\\]|\\.)*)"/);

      if (componentNameMatch && jsxBodyMatch) {
        this.log("Attempting partial extraction from malformed JSON");
        const partial: StructuredComponentSchema = {
          componentName: componentNameMatch[1],
          stateVariables: this.extractArrayField(jsonStr, "stateVariables"),
          effectHooks: this.extractArrayField(jsonStr, "effectHooks"),
          helperFunctions: this.extractArrayField(jsonStr, "helperFunctions"),
          eventHandlers: this.extractArrayField(jsonStr, "eventHandlers"),
          jsxBody: jsxBodyMatch[1].replace(/\\"/g, '"').replace(/\\n/g, "\n"),
          styles: this.extractStylesField(jsonStr),
        };
        return partial;
      }
    } catch (e3) {
      this.logWarn("Partial extraction also failed", { error: String(e3) });
    }

    this.logWarn("Could not parse structured output from LLM response");
    return null;
  }

  assembleComponent(schema: StructuredComponentSchema): AssemblyResult {
    const warnings: string[] = [];
    const lines: string[] = [];

    const componentName = schema.componentName || "App";

    if (Object.keys(schema.styles).length > 0) {
      lines.push("const styles = {");
      for (const [name, props] of Object.entries(schema.styles)) {
        const propsStr = Object.entries(props)
          .map(([k, v]) => `    ${k}: "${v}"`)
          .join(",\n");
        lines.push(`  ${name}: {`);
        lines.push(propsStr);
        lines.push("  },");
      }
      lines.push("};");
      lines.push("");
    }

    for (const fn of schema.helperFunctions) {
      if (!fn.name || !fn.body) {
        warnings.push(`Skipped helper function with missing name or body`);
        continue;
      }
      lines.push(`function ${fn.name}(${fn.params || ""}) {`);
      const bodyLines = fn.body.split("\n");
      for (const bl of bodyLines) {
        lines.push(`  ${bl}`);
      }
      lines.push("}");
      lines.push("");
    }

    lines.push(`function ${componentName}() {`);

    for (const sv of schema.stateVariables) {
      if (!sv.name) {
        warnings.push("Skipped state variable with missing name");
        continue;
      }
      const setter = "set" + sv.name.charAt(0).toUpperCase() + sv.name.slice(1);
      let initVal = sv.initialValue;

      if (sv.type === "string" && initVal && !initVal.startsWith('"') && !initVal.startsWith("'") && !initVal.startsWith("`")) {
        initVal = `"${initVal}"`;
      }

      lines.push(`  const [${sv.name}, ${setter}] = useState(${initVal});`);
    }

    if (schema.stateVariables.length > 0) {
      lines.push("");
    }

    for (const effect of schema.effectHooks) {
      const deps = effect.dependencies || [];
      const depsStr = `[${deps.join(", ")}]`;
      lines.push(`  useEffect(() => {`);
      const bodyLines = effect.body.split("\n");
      for (const bl of bodyLines) {
        lines.push(`    ${bl}`);
      }
      lines.push(`  }, ${depsStr});`);
      lines.push("");
    }

    for (const handler of schema.eventHandlers) {
      if (!handler.name || !handler.body) {
        warnings.push(`Skipped event handler with missing name or body`);
        continue;
      }
      lines.push(`  const ${handler.name} = (${handler.params || ""}) => {`);
      const bodyLines = handler.body.split("\n");
      for (const bl of bodyLines) {
        lines.push(`    ${bl}`);
      }
      lines.push(`  };`);
      lines.push("");
    }

    let jsxBody = schema.jsxBody || "<div>Empty Component</div>";
    if (!jsxBody.trim().startsWith("<")) {
      warnings.push("jsxBody does not start with a JSX element, wrapping in div");
      jsxBody = `<div>${jsxBody}</div>`;
    }

    lines.push(`  return (`);
    lines.push(`    ${jsxBody}`);
    lines.push(`  );`);
    lines.push(`}`);
    lines.push("");

    lines.push(`const root = ReactDOM.createRoot(document.getElementById('root'));`);
    lines.push(`root.render(<${componentName} />);`);

    const code = lines.join("\n");

    const valid = this.validateAssembly(code, warnings);

    this.log("Component assembled", {
      componentName,
      stateCount: schema.stateVariables.length,
      effectCount: schema.effectHooks.length,
      handlerCount: schema.eventHandlers.length,
      helperCount: schema.helperFunctions.length,
      styleCount: Object.keys(schema.styles).length,
      warningCount: warnings.length,
      valid,
    });

    return { code, valid, warnings };
  }

  generateStructured(userPrompt: string, llmOutput: string): AssemblyResult | null {
    if (!this.isStructuredOutput(llmOutput)) {
      this.log("LLM output is not structured JSON, skipping structured generation");
      return null;
    }

    const schema = this.parseStructuredOutput(llmOutput);
    if (!schema) {
      this.logWarn("Failed to parse structured output");
      return null;
    }

    const result = this.assembleComponent(schema);
    this.log("Structured generation complete", {
      valid: result.valid,
      warningCount: result.warnings.length,
      codeLength: result.code.length,
    });

    return result;
  }

  isStructuredOutput(text: string): boolean {
    if (!text || text.trim().length === 0) return false;

    let trimmed = text.trim();

    const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
    if (fenceMatch) {
      trimmed = fenceMatch[1].trim();
    }

    if (!trimmed.startsWith("{")) return false;

    const hasComponentName = /"componentName"\s*:/.test(trimmed);
    const hasJsxBody = /"jsxBody"\s*:/.test(trimmed);
    const hasStateVariables = /"stateVariables"\s*:/.test(trimmed);

    return hasComponentName && (hasJsxBody || hasStateVariables);
  }

  private validateSchema(parsed: any): StructuredComponentSchema | null {
    if (!parsed || typeof parsed !== "object") return null;
    if (!parsed.componentName && !parsed.jsxBody) return null;

    return {
      componentName: parsed.componentName || "App",
      stateVariables: Array.isArray(parsed.stateVariables) ? parsed.stateVariables : [],
      effectHooks: Array.isArray(parsed.effectHooks) ? parsed.effectHooks : [],
      helperFunctions: Array.isArray(parsed.helperFunctions) ? parsed.helperFunctions : [],
      eventHandlers: Array.isArray(parsed.eventHandlers) ? parsed.eventHandlers : [],
      jsxBody: parsed.jsxBody || "<div></div>",
      styles: parsed.styles && typeof parsed.styles === "object" ? parsed.styles : {},
    };
  }

  private extractArrayField(jsonStr: string, fieldName: string): any[] {
    const regex = new RegExp(`"${fieldName}"\\s*:\\s*\\[`, "g");
    const match = regex.exec(jsonStr);
    if (!match) return [];

    let depth = 0;
    let start = match.index + match[0].length - 1;
    let end = start;

    for (let i = start; i < jsonStr.length; i++) {
      if (jsonStr[i] === "[") depth++;
      if (jsonStr[i] === "]") depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }

    try {
      return JSON.parse(jsonStr.substring(start, end));
    } catch {
      return [];
    }
  }

  private extractStylesField(jsonStr: string): Record<string, Record<string, string>> {
    const match = /("styles"\s*:\s*\{)/.exec(jsonStr);
    if (!match) return {};

    let depth = 0;
    let start = match.index + match[0].length - 1;
    let end = start;

    for (let i = start; i < jsonStr.length; i++) {
      if (jsonStr[i] === "{") depth++;
      if (jsonStr[i] === "}") depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }

    try {
      return JSON.parse(jsonStr.substring(start, end));
    } catch {
      return {};
    }
  }

  private validateAssembly(code: string, warnings: string[]): boolean {
    let valid = true;

    const openBraces = (code.match(/\{/g) || []).length;
    const closeBraces = (code.match(/\}/g) || []).length;
    if (openBraces !== closeBraces) {
      warnings.push(`Mismatched braces: ${openBraces} opening, ${closeBraces} closing`);
      valid = false;
    }

    const openParens = (code.match(/\(/g) || []).length;
    const closeParens = (code.match(/\)/g) || []).length;
    if (openParens !== closeParens) {
      warnings.push(`Mismatched parentheses: ${openParens} opening, ${closeParens} closing`);
      valid = false;
    }

    if (!code.includes("ReactDOM.createRoot")) {
      warnings.push("Missing ReactDOM.createRoot render call");
      valid = false;
    }

    if (!code.includes("function App") && !code.includes("function ")) {
      warnings.push("Missing component function declaration");
      valid = false;
    }

    if (!code.includes("return (") && !code.includes("return(")) {
      warnings.push("Missing return statement in component");
      valid = false;
    }

    return valid;
  }
}

export const structuredCodeGenerationService = StructuredCodeGenerationService.getInstance();
