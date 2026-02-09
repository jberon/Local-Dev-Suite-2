import { useState, useCallback, useRef } from "react";
import { BarChart3 } from "lucide-react";
import type { AgentJob } from "@shared/agent-types";

export interface CompletionChartProps {
  jobs: AgentJob[];
}

export function CompletionChart({ jobs }: CompletionChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const completedWithTime = jobs
    .filter(j => j.status === "completed" && j.startedAt && j.completedAt)
    .sort((a, b) => (a.completedAt || 0) - (b.completedAt || 0))
    .slice(-20)
    .map(j => (j.completedAt! - j.startedAt!) / 1000);

  if (completedWithTime.length < 2) return null;

  const max = Math.max(...completedWithTime);
  const min = Math.min(...completedWithTime);
  const range = max - min || 1;
  const w = 220;
  const h = 60;
  const padding = 4;

  const pointCoords = completedWithTime.map((v, i) => ({
    x: (i / (completedWithTime.length - 1)) * (w - padding * 2) + padding,
    y: h - ((v - min) / range) * (h - padding * 2) - padding,
    value: v,
  }));

  const points = pointCoords.map(p => `${p.x},${p.y}`).join(" ");

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    let closestIdx = 0;
    let closestDist = Infinity;
    pointCoords.forEach((p, i) => {
      const dist = Math.abs(p.x - mouseX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    });
    setHoverIndex(closestIdx);
  }, [pointCoords]);

  const handleMouseLeave = useCallback(() => {
    setHoverIndex(null);
  }, []);

  const hoverPoint = hoverIndex !== null ? pointCoords[hoverIndex] : null;

  return (
    <div className="flex items-center gap-2" data-testid="chart-completion-times">
      <BarChart3 className="h-3 w-3 text-muted-foreground" />
      <svg
        ref={svgRef}
        width={w}
        height={h}
        className="shrink-0 cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        data-testid="sparkline-svg"
      >
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-primary/60"
        />
        {hoverPoint && (
          <>
            <circle
              cx={hoverPoint.x}
              cy={hoverPoint.y}
              r="3.5"
              className="fill-primary stroke-background"
              strokeWidth="1.5"
              data-testid="sparkline-hover-dot"
            />
            <text
              x={hoverPoint.x}
              y={hoverPoint.y - 8}
              textAnchor="middle"
              className="fill-foreground text-[9px] font-medium"
              data-testid="sparkline-hover-label"
            >
              {hoverPoint.value.toFixed(1)}s
            </text>
          </>
        )}
      </svg>
      <span className="text-[10px] text-muted-foreground" data-testid="text-last-completion-time">
        {completedWithTime[completedWithTime.length - 1].toFixed(0)}s last
      </span>
    </div>
  );
}
