import { useMemo, memo } from "react";
import { Badge } from "@/components/ui/badge";
import { FileCode } from "lucide-react";
import type { StatusType } from "../status-indicator";

export const FormattedMessageContent = memo(function FormattedMessageContent({ content }: { content: string }) {
  const elements = useMemo(() => {
    const lines = content.split('\n');
    const result: JSX.Element[] = [];
    let currentSection: string[] = [];
    let sectionIndex = 0;

    const flushSection = () => {
      if (currentSection.length > 0) {
        result.push(
          <p key={`section-${sectionIndex}`} className="text-sm leading-relaxed whitespace-pre-wrap">
            {currentSection.join('\n')}
          </p>
        );
        currentSection = [];
        sectionIndex++;
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.match(/^```/)) {
        flushSection();
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].match(/^```/)) {
          codeLines.push(lines[i]);
          i++;
        }
        result.push(
          <div key={`code-${sectionIndex}`} className="my-2 rounded-md bg-muted/50 border overflow-hidden" data-testid={`code-block-${sectionIndex}`}>
            <div className="px-3 py-1.5 bg-muted/80 border-b flex items-center gap-2">
              <FileCode className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-medium">Code</span>
            </div>
            <pre className="p-3 text-xs overflow-x-auto">
              <code>{codeLines.join('\n')}</code>
            </pre>
          </div>
        );
        sectionIndex++;
      } else if (line.startsWith('# ')) {
        flushSection();
        result.push(
          <h3 key={`h-${sectionIndex}`} className="text-base font-semibold mt-3 mb-1">
            {line.substring(2)}
          </h3>
        );
        sectionIndex++;
      } else if (line.startsWith('## ')) {
        flushSection();
        result.push(
          <h4 key={`h-${sectionIndex}`} className="text-sm font-semibold mt-2 mb-1">
            {line.substring(3)}
          </h4>
        );
        sectionIndex++;
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        flushSection();
        result.push(
          <div key={`li-${sectionIndex}`} className="flex gap-2 text-sm pl-2">
            <span className="text-muted-foreground">•</span>
            <span>{line.substring(2)}</span>
          </div>
        );
        sectionIndex++;
      } else if (line.match(/^\d+\. /)) {
        flushSection();
        const num = line.match(/^(\d+)\. /)?.[1];
        result.push(
          <div key={`li-${sectionIndex}`} className="flex gap-2 text-sm pl-2">
            <span className="text-muted-foreground min-w-[1.25rem]">{num}.</span>
            <span>{line.replace(/^\d+\. /, '')}</span>
          </div>
        );
        sectionIndex++;
      } else {
        currentSection.push(line);
      }
    }

    flushSection();
    return result;
  }, [content]);

  return <>{elements}</>;
});

const SUGGESTION_CHIPS = [
  "Make it responsive",
  "Add dark mode toggle",
  "Improve the styling",
  "Add form validation",
  "Add loading states",
  "Make it mobile-friendly",
  "Add error handling",
  "Improve accessibility",
];

export function SuggestionChips({ onSend }: { onSend: (content: string) => void }) {
  const chips = useMemo(() => {
    const shuffled = [...SUGGESTION_CHIPS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 4);
  }, []);

  return (
    <div className="pl-9 flex flex-wrap gap-1.5 mt-2" data-testid="suggestion-chips">
      {chips.map((chip) => (
        <Badge
          key={chip}
          variant="outline"
          className="cursor-pointer text-xs font-normal"
          onClick={() => onSend(chip)}
          data-testid={`chip-${chip.toLowerCase().replace(/\s+/g, '-')}`}
        >
          {chip}
        </Badge>
      ))}
    </div>
  );
}

export function getStatusFromPhase(phase: string | null | undefined): StatusType {
  if (!phase) return "thinking";
  const lower = phase.toLowerCase();
  if (lower.includes("build")) return "building";
  if (lower.includes("generat")) return "generating";
  if (lower.includes("optimi")) return "optimizing";
  if (lower.includes("search")) return "searching";
  if (lower.includes("edit") || lower.includes("writ")) return "editing";
  if (lower.includes("check") || lower.includes("valid")) return "checking";
  if (lower.includes("complete") || lower.includes("done")) return "complete";
  return "thinking";
}
