import { MessageSquare, Eye, Wrench, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export type MobileTab = "chat" | "preview" | "tools" | "team";

interface MobileTabBarProps {
  activeTab: MobileTab;
  onTabChange: (tab: MobileTab) => void;
  hasCode: boolean;
  isGenerating: boolean;
  hasActiveDiscussion?: boolean;
  previewReady?: boolean;
}

export function MobileTabBar({ activeTab, onTabChange, hasCode, isGenerating, hasActiveDiscussion, previewReady }: MobileTabBarProps) {
  const tabs: { id: MobileTab; label: string; icon: typeof MessageSquare }[] = [
    { id: "chat", label: "Chat", icon: MessageSquare },
    { id: "preview", label: "Preview", icon: Eye },
    { id: "team", label: "Team", icon: Users },
    { id: "tools", label: "Tools", icon: Wrench },
  ];

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      data-testid="mobile-tab-bar"
    >
      <div className="flex items-stretch h-16">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          const isPreviewPulse = tab.id === "preview" && previewReady && !isActive;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-1 transition-colors relative",
                isActive
                  ? "text-primary"
                  : isPreviewPulse
                    ? "text-emerald-500"
                    : "text-muted-foreground"
              )}
              data-testid={`mobile-tab-${tab.id}`}
              aria-label={`${tab.label} tab`}
            >
              {isActive && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-full bg-primary" />
              )}
              {isPreviewPulse && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-full bg-emerald-500 animate-pulse" />
              )}
              <div className="relative">
                <Icon className={cn(
                  "h-5 w-5",
                  isActive && "stroke-[2.5px]",
                  isPreviewPulse && "animate-pulse stroke-[2.5px]"
                )} />
                {tab.id === "preview" && hasCode && !isPreviewPulse && (
                  <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-background" />
                )}
                {tab.id === "chat" && isGenerating && (
                  <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-orange-500 border-2 border-background animate-pulse" />
                )}
                {tab.id === "team" && hasActiveDiscussion && (
                  <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-purple-500 border-2 border-background animate-pulse" />
                )}
              </div>
              <span className={cn(
                "text-[11px] leading-none",
                isActive ? "font-semibold" : "font-medium",
                isPreviewPulse && "font-semibold text-emerald-500"
              )}>{isPreviewPulse ? "Ready!" : tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
