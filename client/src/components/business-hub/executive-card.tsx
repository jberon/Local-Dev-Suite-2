import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

interface Executive {
  id: string;
  name: string;
  title: string;
  emoji: string;
  expertise: string[];
  budgetPhilosophy: string;
}

interface ExecutiveCardProps {
  executive: Executive;
  isActive: boolean;
  currentAction?: string;
  onClick?: () => void;
}

export function ExecutiveCard({ executive, isActive, currentAction, onClick }: ExecutiveCardProps) {
  return (
    <div
      className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-200 ${
        isActive
          ? "border-primary/30 bg-primary/5 shadow-sm"
          : "border-border/40 hover:border-border/60 hover:bg-muted/30"
      }`}
      onClick={onClick}
      data-testid={`card-executive-${executive.id}`}
    >
      <div className="flex items-center gap-3">
        <div className="text-2xl shrink-0">{executive.emoji}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-medium text-sm truncate tracking-tight">{executive.name}</h4>
            {isActive && (
              <Loader2 className="h-3 w-3 animate-spin text-primary shrink-0" />
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate">{executive.title}</p>
        </div>
      </div>
      {isActive && currentAction && (
        <p className="text-xs text-primary mt-2.5 line-clamp-2">{currentAction}</p>
      )}
      {!isActive && (
        <div className="flex flex-wrap gap-1 mt-2.5">
          {executive.expertise.slice(0, 3).map((skill) => (
            <Badge key={skill} variant="secondary" className="text-[10px] py-0 rounded-full">
              {skill}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
