import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Terminal, Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { CommandBlockProps } from "./types";

export function CommandBlock({ command, description }: CommandBlockProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    await navigator.clipboard.writeText(command);
    setCopied(true);
    toast({ title: "Copied!", description: "Command copied to clipboard" });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative">
      {description && (
        <p className="text-sm text-muted-foreground mb-1">{description}</p>
      )}
      <div className="flex items-center gap-2 bg-muted/50 rounded-md p-3 font-mono text-sm">
        <Terminal className="h-4 w-4 text-muted-foreground shrink-0" />
        <code className="flex-1 overflow-x-auto">{command}</code>
        <Button
          size="icon"
          variant="ghost"
          onClick={handleCopy}
          data-testid={`button-copy-${command.split(" ")[0]}`}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-green-500" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>
    </div>
  );
}
