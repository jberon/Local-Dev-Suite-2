import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { X, Plug, MessageSquare, Code } from "lucide-react";
import { storage } from "@/lib/storage-service";

const DISMISSED_KEY = "localforge-first-run-dismissed" as const;

interface FirstRunBannerProps {
  onOpenSettings?: () => void;
}

export function FirstRunBanner({ onOpenSettings }: FirstRunBannerProps) {
  const [dismissed, setDismissed] = useState(() => {
    return storage.get(DISMISSED_KEY, false) === true;
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    storage.set(DISMISSED_KEY, true);
  };

  const steps = [
    {
      icon: Plug,
      title: "Connect",
      description: "Point to LM Studio or a cloud provider in Settings",
    },
    {
      icon: MessageSquare,
      title: "Describe",
      description: "Type what you want to build in plain language",
    },
    {
      icon: Code,
      title: "Build",
      description: "Get working React code you can preview and refine",
    },
  ];

  return (
    <Card
      className="w-full max-w-[600px] mb-6 p-4 relative"
      data-testid="card-first-run-banner"
    >
      <Button
        size="icon"
        variant="ghost"
        className="absolute top-2 right-2"
        onClick={handleDismiss}
        data-testid="button-dismiss-banner"
      >
        <X className="w-4 h-4" />
      </Button>

      <p className="text-sm font-medium text-foreground mb-3" data-testid="text-banner-title">
        Get started in three steps
      </p>

      <div className="grid grid-cols-3 gap-3">
        {steps.map((step, i) => (
          <button
            key={step.title}
            className="flex flex-col items-center text-center gap-1.5 p-2 rounded-md hover-elevate"
            onClick={step.title === "Connect" && onOpenSettings ? onOpenSettings : undefined}
            data-testid={`button-step-${step.title.toLowerCase()}`}
          >
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary">
              <step.icon className="w-4 h-4" />
            </div>
            <span className="text-xs font-medium text-foreground">
              {i + 1}. {step.title}
            </span>
            <span className="text-xs text-muted-foreground leading-tight">
              {step.description}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}
