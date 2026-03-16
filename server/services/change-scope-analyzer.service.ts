import { BaseService } from "../lib/base-service";

export interface CodeSection {
  name: string;
  type: "function" | "component" | "hook" | "constant" | "import" | "style" | "class" | "type";
  startLine: number;
  endLine: number;
  code: string;
}

export interface FileScope {
  filePath: string;
  sections: CodeSection[];
  fullContent: string;
}

export interface ChangeScope {
  strategy: "targeted-patch" | "section-rewrite" | "full-regeneration";
  reason: string;
  affectedFiles: Array<{
    path: string;
    affectedSections: CodeSection[];
    contextSections: CodeSection[];
    fullContent: string;
  }>;
  estimatedChangeRatio: number;
}

class ChangeScopeAnalyzerService extends BaseService {
  private static instance: ChangeScopeAnalyzerService;

  private constructor() {
    super("ChangeScopeAnalyzerService");
  }

  static getInstance(): ChangeScopeAnalyzerService {
    if (!ChangeScopeAnalyzerService.instance) {
      ChangeScopeAnalyzerService.instance = new ChangeScopeAnalyzerService();
    }
    return ChangeScopeAnalyzerService.instance;
  }

  destroy(): void {
    this.log("Shutting down ChangeScopeAnalyzerService");
  }

  analyzeScope(
    userPrompt: string,
    existingCode: string,
    files?: Array<{ path: string; content: string }>
  ): ChangeScope {
    if (!existingCode || existingCode.length < 200) {
      return {
        strategy: "full-regeneration",
        reason: "Existing code is too small for targeted patching",
        affectedFiles: [],
        estimatedChangeRatio: 1.0,
      };
    }

    if (this.isFullRegenRequest(userPrompt)) {
      return {
        strategy: "full-regeneration",
        reason: "Request indicates a complete rewrite or redesign",
        affectedFiles: [],
        estimatedChangeRatio: 1.0,
      };
    }

    const fileList = files && files.length > 0
      ? files
      : [{ path: "App.tsx", content: existingCode }];

    if (this.isMicroEdit(userPrompt) && !this.hasMajorChangeIntent(userPrompt)) {
      const targetKeywords = this.extractTargetKeywords(userPrompt);

      let bestFile = fileList[0];
      let bestAffected: CodeSection[] = [];
      let bestScore = 0;

      for (const file of fileList) {
        const sections = this.parseCodeSections(file.content);
        const affected = this.findAffectedSections(sections, userPrompt, targetKeywords);
        const score = affected.length;
        if (score > bestScore) {
          bestScore = score;
          bestFile = file;
          bestAffected = affected;
        }
      }

      const allSections = this.parseCodeSections(bestFile.content);
      const contextSections = bestAffected.length > 0 ? this.findContextSections(allSections, bestAffected) : [];

      return {
        strategy: "targeted-patch",
        reason: "Micro-edit detected — fast-path to targeted patch",
        affectedFiles: [{
          path: bestFile.path,
          affectedSections: bestAffected.length > 0 ? bestAffected.slice(0, 2) : allSections.filter(s => s.type === "component").slice(0, 1),
          contextSections,
          fullContent: bestFile.content,
        }],
        estimatedChangeRatio: 0.05,
      };
    }

    const targetKeywords = this.extractTargetKeywords(userPrompt);
    const affectedFiles: ChangeScope["affectedFiles"] = [];

    for (const file of fileList) {
      const sections = this.parseCodeSections(file.content);
      const affected = this.findAffectedSections(sections, userPrompt, targetKeywords);

      if (affected.length > 0) {
        const contextSections = this.findContextSections(sections, affected);
        affectedFiles.push({
          path: file.path,
          affectedSections: affected,
          contextSections,
          fullContent: file.content,
        });
      }
    }

    if (affectedFiles.length === 0) {
      const mainFile = fileList.find(f =>
        f.path.includes("App.") || f.path.includes("index.") || f.path.includes("main.")
      ) || fileList[0];

      const sections = this.parseCodeSections(mainFile.content);
      affectedFiles.push({
        path: mainFile.path,
        affectedSections: sections.filter(s => s.type === "component" || s.type === "function").slice(0, 2),
        contextSections: sections.filter(s => s.type === "import"),
        fullContent: mainFile.content,
      });
    }

    const totalLines = fileList.reduce((sum, f) => sum + f.content.split("\n").length, 0);
    const affectedLines = affectedFiles.reduce(
      (sum, f) => sum + f.affectedSections.reduce((s, sec) => s + (sec.endLine - sec.startLine + 1), 0),
      0
    );
    const changeRatio = totalLines > 0 ? affectedLines / totalLines : 1.0;

    let strategy: ChangeScope["strategy"];
    let reason: string;

    if (changeRatio <= 0.3 && affectedFiles.length <= 2) {
      strategy = "targeted-patch";
      reason = `Narrow change scope (~${Math.round(changeRatio * 100)}% of code affected)`;
    } else if (changeRatio <= 0.5) {
      strategy = "section-rewrite";
      reason = `Moderate change scope (~${Math.round(changeRatio * 100)}% of code affected)`;
    } else {
      strategy = "full-regeneration";
      reason = `Broad change scope (~${Math.round(changeRatio * 100)}% of code affected)`;
    }

    return {
      strategy,
      reason,
      affectedFiles,
      estimatedChangeRatio: changeRatio,
    };
  }

  parseCodeSections(code: string): CodeSection[] {
    const lines = code.split("\n");
    const sections: CodeSection[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      const importMatch = line.match(/^import\s/);
      if (importMatch) {
        const startLine = i;
        while (i < lines.length && !lines[i].includes(";") && !lines[i].match(/['"];\s*$/)) {
          i++;
        }
        sections.push({
          name: "imports",
          type: "import",
          startLine,
          endLine: i,
          code: lines.slice(startLine, i + 1).join("\n"),
        });
        i++;
        continue;
      }

      const componentMatch = line.match(
        /^(?:export\s+(?:default\s+)?)?(?:const|function)\s+([A-Z]\w*)\s*(?:[:=]\s*(?:React\.)?(?:FC|memo|forwardRef)\s*[<(]|[=(]\s*(?:\([^)]*\)|[^=]*)\s*(?:=>|{)|\s*\()/
      );
      if (componentMatch) {
        const name = componentMatch[1];
        const startLine = i;
        const endLine = this.findBlockEnd(lines, i);
        sections.push({
          name,
          type: "component",
          startLine,
          endLine,
          code: lines.slice(startLine, endLine + 1).join("\n"),
        });
        i = endLine + 1;
        continue;
      }

      const hookMatch = line.match(
        /^(?:export\s+)?(?:const|function)\s+(use[A-Z]\w*)\s*(?:[=(])/
      );
      if (hookMatch) {
        const name = hookMatch[1];
        const startLine = i;
        const endLine = this.findBlockEnd(lines, i);
        sections.push({
          name,
          type: "hook",
          startLine,
          endLine,
          code: lines.slice(startLine, endLine + 1).join("\n"),
        });
        i = endLine + 1;
        continue;
      }

      const functionMatch = line.match(
        /^(?:export\s+(?:default\s+)?)?(?:const|let|var|function|async\s+function)\s+([a-z]\w*)\s*(?:[=(])/
      );
      if (functionMatch) {
        const name = functionMatch[1];
        const startLine = i;
        const endLine = this.findBlockEnd(lines, i);
        sections.push({
          name,
          type: "function",
          startLine,
          endLine,
          code: lines.slice(startLine, endLine + 1).join("\n"),
        });
        i = endLine + 1;
        continue;
      }

      const typeMatch = line.match(
        /^(?:export\s+)?(?:interface|type)\s+(\w+)/
      );
      if (typeMatch) {
        const name = typeMatch[1];
        const startLine = i;
        const endLine = this.findBlockEnd(lines, i);
        sections.push({
          name,
          type: "type",
          startLine,
          endLine,
          code: lines.slice(startLine, endLine + 1).join("\n"),
        });
        i = endLine + 1;
        continue;
      }

      const constMatch = line.match(
        /^(?:export\s+)?(?:const|let|var)\s+([A-Z_][A-Z_0-9]*)\s*=/
      );
      if (constMatch) {
        const name = constMatch[1];
        const startLine = i;
        const endLine = this.findBlockEnd(lines, i);
        sections.push({
          name,
          type: "constant",
          startLine,
          endLine,
          code: lines.slice(startLine, endLine + 1).join("\n"),
        });
        i = endLine + 1;
        continue;
      }

      i++;
    }

    return sections;
  }

  private findBlockEnd(lines: string[], startLine: number): number {
    let braceDepth = 0;
    let parenDepth = 0;
    let inString = false;
    let stringChar = "";
    let foundOpener = false;

    for (let i = startLine; i < lines.length; i++) {
      const line = lines[i];
      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        const prev = j > 0 ? line[j - 1] : "";

        if (inString) {
          if (ch === stringChar && prev !== "\\") inString = false;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === "`") {
          inString = true;
          stringChar = ch;
          continue;
        }
        if (ch === "{") { braceDepth++; foundOpener = true; }
        else if (ch === "}") braceDepth--;
        else if (ch === "(") { parenDepth++; foundOpener = true; }
        else if (ch === ")") parenDepth--;
      }

      if (foundOpener && braceDepth <= 0 && parenDepth <= 0) {
        return i;
      }

      if (!foundOpener && i > startLine && line.trim().endsWith(";")) {
        return i;
      }
    }

    return Math.min(startLine + 30, lines.length - 1);
  }

  private extractTargetKeywords(prompt: string): string[] {
    const keywords: string[] = [];

    const elementPatterns = [
      /\b(button|header|footer|nav|sidebar|modal|dialog|form|input|table|card|menu|dropdown|list|panel|section|container|banner|hero|badge|tab|tooltip|avatar|checkbox|select|textarea|label|link|image|icon|spinner|pagination)\b/gi,
    ];
    for (const pattern of elementPatterns) {
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(prompt)) !== null) {
        keywords.push(match[1].toLowerCase());
      }
    }

    const quotedMatch = prompt.match(/["']([^"']+)["']/g);
    if (quotedMatch) {
      for (const q of quotedMatch) {
        keywords.push(q.replace(/["']/g, "").toLowerCase());
      }
    }

    const cssPatterns = /\b(color|background|font|padding|margin|border|shadow|opacity|width|height|gap|flex|grid|text|display|position|z-index|overflow|transition|animation|transform|rounded)\b/gi;
    let cssMatch: RegExpExecArray | null;
    while ((cssMatch = cssPatterns.exec(prompt)) !== null) {
      keywords.push(cssMatch[1].toLowerCase());
    }

    const namePatterns = /\b([A-Z][a-zA-Z0-9]+(?:Component|Button|Card|Panel|Modal|Form|Header|Footer|Nav|Sidebar|Page|View|Screen|Layout|Container|Wrapper|List|Item|Row|Cell))\b/g;
    let nameMatch: RegExpExecArray | null;
    while ((nameMatch = namePatterns.exec(prompt)) !== null) {
      keywords.push(nameMatch[1].toLowerCase());
    }

    return [...new Set(keywords)];
  }

  private findAffectedSections(
    sections: CodeSection[],
    prompt: string,
    targetKeywords: string[]
  ): CodeSection[] {
    const lowerPrompt = prompt.toLowerCase();
    const affected: Array<{ section: CodeSection; score: number }> = [];

    for (const section of sections) {
      if (section.type === "import") continue;

      let score = 0;
      const lowerName = section.name.toLowerCase();
      const lowerCode = section.code.toLowerCase();

      if (lowerPrompt.includes(lowerName)) {
        score += 5;
      }

      for (const keyword of targetKeywords) {
        if (lowerName.includes(keyword)) score += 3;
        if (lowerCode.includes(keyword)) score += 1;
      }

      if (section.type === "component") {
        for (const keyword of targetKeywords) {
          const tagPattern = new RegExp(`<${keyword}[\\s/>]`, "i");
          if (tagPattern.test(section.code)) score += 2;
        }
      }

      if (score > 0) {
        affected.push({ section, score });
      }
    }

    affected.sort((a, b) => b.score - a.score);
    return affected.slice(0, 5).map(a => a.section);
  }

  private findContextSections(
    allSections: CodeSection[],
    affectedSections: CodeSection[]
  ): CodeSection[] {
    const context: CodeSection[] = [];
    const affectedNames = new Set(affectedSections.map(s => s.name));

    const imports = allSections.filter(s => s.type === "import");
    context.push(...imports);

    for (const affected of affectedSections) {
      for (const section of allSections) {
        if (affectedNames.has(section.name)) continue;
        if (context.some(c => c.name === section.name)) continue;

        if (affected.code.includes(section.name)) {
          context.push(section);
        }
      }
    }

    return context;
  }

  private hasMajorChangeIntent(prompt: string): boolean {
    const majorPatterns = [
      /\b(add|implement|create|build)\s+(a\s+)?(new\s+)?(page|route|system|feature|module|database|schema|api|endpoint|auth|authentication|authorization)\b/i,
      /\b(integrate|connect|setup|configure)\s+(a\s+)?(new\s+)?(database|api|service|provider|payment|webhook)\b/i,
      /\b(refactor|restructure|reorganize|migrate)\b/i,
      /\b(add|implement)\s+(login|signup|registration|checkout|payment|dashboard)\b/i,
      /\band\s+(add|implement|create|build)\b/i,
    ];
    return majorPatterns.some(p => p.test(prompt));
  }

  private isMicroEdit(prompt: string): boolean {
    const microPatterns = [
      /\b(change|update|set|make|switch)\s+(the\s+)?(color|colour|background|bg)\b/i,
      /\b(make|change)\s+(the\s+)?(button|text|font|heading|title|label)\s+(bigger|smaller|larger|bolder|lighter|italic)\b/i,
      /\b(change|update|set)\s+(the\s+)?(font[\s-]?size|text[\s-]?size|size)\b/i,
      /\b(add|remove|change|update)\s+(the\s+)?(border|shadow|padding|margin|spacing|gap|radius|rounded)\b/i,
      /\b(change|update|fix|correct)\s+(the\s+)?(text|label|title|heading|placeholder|tooltip)\s+(to|from|that\s+says)\b/i,
      /\b(hide|show|toggle|remove|disable|enable)\s+(the\s+)?(button|link|icon|image|badge|spinner|divider)\b/i,
      /\b(center|align|move)\s+(the\s+)?(text|button|image|icon|title|heading|content)\b/i,
      /\b(increase|decrease|reduce|bump)\s+(the\s+)?(padding|margin|spacing|gap|font|size|width|height|opacity)\b/i,
      /\b(make\s+it|change\s+it\s+to)\s+(red|blue|green|white|black|gray|grey|purple|orange|yellow|pink|dark|light)\b/i,
      /\b(rename|change\s+the\s+name)\b/i,
      /\bfix\s+(the\s+)?(typo|spelling|capitalization)\b/i,
    ];
    return microPatterns.some(p => p.test(prompt));
  }

  private isFullRegenRequest(prompt: string): boolean {
    const patterns = [
      /\b(redesign|rewrite|rebuild|redo|start\s+over|from\s+scratch|completely\s+different|overhaul)\b/i,
      /\b(new\s+layout|new\s+design|whole\s+new|entirely\s+new|brand\s+new)\b/i,
    ];
    return patterns.some(p => p.test(prompt));
  }

  buildPatchContext(scope: ChangeScope): string {
    if (scope.affectedFiles.length === 0) return "";

    const parts: string[] = [];

    for (const file of scope.affectedFiles) {
      parts.push(`FILE: ${file.path}`);

      if (file.contextSections.length > 0) {
        parts.push("--- Context (DO NOT MODIFY) ---");
        for (const sec of file.contextSections) {
          parts.push(`// ${sec.type}: ${sec.name} (lines ${sec.startLine + 1}-${sec.endLine + 1})`);
          parts.push(sec.code);
        }
      }

      parts.push("--- Sections to modify ---");
      for (const sec of file.affectedSections) {
        parts.push(`// ${sec.type}: ${sec.name} (lines ${sec.startLine + 1}-${sec.endLine + 1})`);
        parts.push(sec.code);
      }

      parts.push("");
    }

    return parts.join("\n");
  }
}

export const changeScopeAnalyzerService = ChangeScopeAnalyzerService.getInstance();
