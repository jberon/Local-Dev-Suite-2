import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Terminal, Copy, Check, FileCode } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function CommandBlock({ command, description }: { command: string; description?: string }) {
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
          data-testid={`button-copy-command`}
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

export function FilePreviewCard({ title, content, onCopy }: { title: string; content: string; onCopy: () => void }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium flex items-center gap-2">
          <FileCode className="h-4 w-4" />
          {title}
        </p>
        <Button size="sm" variant="outline" onClick={onCopy} data-testid={`button-copy-${title.replace(/\./g, "-")}`}>
          <Copy className="h-3.5 w-3.5 mr-1" />
          Copy
        </Button>
      </div>
      <ScrollArea className="h-40 rounded-md border bg-muted/30">
        <pre className="p-3 text-xs font-mono">{content}</pre>
      </ScrollArea>
    </div>
  );
}
