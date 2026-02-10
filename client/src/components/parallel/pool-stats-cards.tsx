import { Card, CardContent } from "@/components/ui/card";
import type { PoolStats } from "./types";

interface PoolStatsCardsProps {
  stats: PoolStats;
}

export function PoolStatsCards({ stats }: PoolStatsCardsProps) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <Card>
        <CardContent className="p-3 text-center">
          <div className="text-lg font-bold" data-testid="text-total-slots">{stats.totalSlots}</div>
          <div className="text-xs text-muted-foreground">Total Slots</div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-3 text-center">
          <div className="text-lg font-bold text-green-500" data-testid="text-available-slots">{stats.availableSlots}</div>
          <div className="text-xs text-muted-foreground">Available</div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-3 text-center">
          <div className="text-lg font-bold text-amber-500" data-testid="text-busy-slots">{stats.busySlots}</div>
          <div className="text-xs text-muted-foreground">Busy</div>
        </CardContent>
      </Card>
    </div>
  );
}
