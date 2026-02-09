import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  Filter,
  Activity,
  FileCode,
  XCircle,
} from "lucide-react";
import type { AnalyticsEvent } from "@shared/schema";

export interface ExplorerTabProps {
  filteredEvents: AnalyticsEvent[];
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
}

function getEventIcon(type: string) {
  switch (type) {
    case "generation_completed": return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    case "generation_failed": return <XCircle className="h-4 w-4 text-red-500" />;
    case "generation_started": return <Activity className="h-4 w-4 text-blue-500" />;
    case "error_occurred": return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
    default: return <FileCode className="h-4 w-4 text-muted-foreground" />;
  }
}

export function ExplorerTab({ filteredEvents, statusFilter, onStatusFilterChange }: ExplorerTabProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <CardTitle className="text-base">Event Log</CardTitle>
            <CardDescription>Detailed history of all events</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={onStatusFilterChange}>
              <SelectTrigger className="w-32" data-testid="select-status-filter">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" data-testid="status-all">All Events</SelectItem>
                <SelectItem value="success" data-testid="status-success">Successful</SelectItem>
                <SelectItem value="failed" data-testid="status-failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[500px]">
          {filteredEvents.length > 0 ? (
            <div className="space-y-2">
              {filteredEvents.slice(0, 100).map((event) => (
                <div 
                  key={event.id} 
                  className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  data-testid={`event-${event.id}`}
                >
                  {getEventIcon(event.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium capitalize">
                      {event.type.replace(/_/g, " ")}
                    </p>
                    {event.data && Object.keys(event.data).length > 0 && (
                      <p className="text-xs text-muted-foreground truncate">
                        {JSON.stringify(event.data).slice(0, 100)}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(event.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Search className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No events match your filters</p>
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
