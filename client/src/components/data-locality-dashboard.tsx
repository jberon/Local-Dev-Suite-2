import { HardDrive, Cloud, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface DataLocalityDashboardProps {
  airGapMode: boolean;
}

interface LocalityRow {
  slug: string;
  name: string;
  alwaysLocal: boolean;
  localDescription: string;
  cloudDescription?: string;
}

const DATA_CATEGORIES: LocalityRow[] = [
  {
    slug: "source-code",
    name: "Source Code",
    alwaysLocal: true,
    localDescription: "Your generated code never leaves your machine",
  },
  {
    slug: "project-files",
    name: "Project Files",
    alwaysLocal: true,
    localDescription: "All files stored in your local database",
  },
  {
    slug: "chat-history",
    name: "Chat History",
    alwaysLocal: true,
    localDescription: "Conversation history stays on your machine",
  },
  {
    slug: "llm-inference",
    name: "LLM Inference",
    alwaysLocal: true,
    localDescription: "AI processing happens on your hardware",
  },
  {
    slug: "web-search",
    name: "Web Search",
    alwaysLocal: false,
    localDescription: "Blocked by air-gap mode",
    cloudDescription: "May use external search APIs",
  },
  {
    slug: "code-review",
    name: "Code Review",
    alwaysLocal: false,
    localDescription: "Blocked by air-gap mode",
    cloudDescription: "Optional cloud AI review",
  },
  {
    slug: "model-downloads",
    name: "Model Downloads",
    alwaysLocal: false,
    localDescription: "Blocked by air-gap mode",
    cloudDescription: "Downloads from model repositories",
  },
];

export function DataLocalityDashboard({ airGapMode }: DataLocalityDashboardProps) {
  return (
    <div className="space-y-2" data-testid="data-locality-dashboard">
      {DATA_CATEGORIES.map((category) => {
        const isLocal = category.alwaysLocal || airGapMode;
        const isBlocked = !category.alwaysLocal && airGapMode;
        const description = category.alwaysLocal
          ? category.localDescription
          : airGapMode
            ? category.localDescription
            : category.cloudDescription!;

        let badgeLabel: string;
        let badgeClass: string;
        if (category.alwaysLocal) {
          badgeLabel = "Local";
          badgeClass = "text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
        } else if (airGapMode) {
          badgeLabel = "Blocked";
          badgeClass = "text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
        } else {
          badgeLabel = "Cloud Optional";
          badgeClass = "text-amber-600 dark:text-amber-400 border-amber-500/30";
        }

        const Icon = category.alwaysLocal
          ? HardDrive
          : airGapMode
            ? ShieldCheck
            : Cloud;

        const iconClass = category.alwaysLocal
          ? "text-emerald-600 dark:text-emerald-400"
          : airGapMode
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-amber-600 dark:text-amber-400";

        return (
          <div
            key={category.slug}
            className="flex items-center gap-3 p-3 rounded-md border"
            data-testid={`locality-row-${category.slug}`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${iconClass}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{category.name}</p>
              <p className="text-xs text-muted-foreground">{description}</p>
            </div>
            <Badge
              variant="outline"
              className={`shrink-0 no-default-hover-elevate ${badgeClass}`}
            >
              {badgeLabel}
            </Badge>
          </div>
        );
      })}
    </div>
  );
}
