import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, Loader2 } from "lucide-react";
import type { ModelSlot } from "./types";
import { ROLE_COLORS, truncateModel } from "./types";

interface ActiveSlotsCardProps {
  busySlots: ModelSlot[];
}

export function ActiveSlotsCard({ busySlots }: ActiveSlotsCardProps) {
  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Activity className="h-4 w-4 text-amber-500" />
          Active Slots
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-2">
        {busySlots.map((slot) => (
          <div key={slot.id} className="flex items-center gap-2 text-xs" data-testid={`slot-active-${slot.id}`}>
            <Loader2 className="h-3 w-3 animate-spin text-amber-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="font-mono truncate">{truncateModel(slot.model)}</div>
              <div className="text-muted-foreground truncate">
                {slot.currentTask || "working..."}
              </div>
            </div>
            <Badge variant="outline" className={ROLE_COLORS[slot.role]}>
              {slot.role}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
