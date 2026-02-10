import { Card } from "@/components/ui/card";
import { ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export function FeatureItem({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="p-3 rounded-md bg-muted/30">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="h-4 w-4 text-foreground shrink-0" />
        <p className="text-sm font-medium text-foreground">{title}</p>
      </div>
      <p className="text-xs text-muted-foreground ml-6">{description}</p>
    </div>
  );
}

export function ArchSection({ icon: Icon, title, description, children, testId }: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <Card className="overflow-visible" data-testid={testId}>
      <div className="p-5 space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Icon className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          </div>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
      </div>
    </Card>
  );
}

export function SubSystem({ title, items }: { title: string; items: Array<{ name: string; detail: string }> }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <div className="space-y-1.5">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-2 text-xs">
            <ChevronRight className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <span className="font-medium text-foreground">{item.name}</span>
              <span className="text-muted-foreground"> - {item.detail}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
