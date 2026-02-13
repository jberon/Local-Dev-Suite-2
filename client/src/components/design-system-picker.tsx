import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Palette, Check, Type } from "lucide-react";
import type { DesignPreset } from "@shared/schema";

const CATEGORY_LABELS: Record<string, string> = {
  all: "All",
  minimal: "Minimal",
  modern: "Modern",
  playful: "Playful",
  corporate: "Corporate",
  creative: "Creative",
  bold: "Bold",
};

interface DesignSystemPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectPreset: (preset: DesignPreset) => void;
  selectedPresetId?: string;
}

export function DesignSystemPicker({ open, onOpenChange, onSelectPreset, selectedPresetId }: DesignSystemPickerProps) {
  const [activeCategory, setActiveCategory] = useState("all");

  const { data: presets = [], isLoading } = useQuery<DesignPreset[]>({
    queryKey: ["/api/design-presets"],
    enabled: open,
  });

  const filtered = activeCategory === "all"
    ? presets
    : presets.filter(p => p.category === activeCategory);

  const categories = ["all", ...Array.from(new Set(presets.map(p => p.category)))];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" data-testid="dialog-design-picker">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-design-picker-title">
            <Palette className="h-5 w-5 text-primary" />
            Design System
          </DialogTitle>
          <DialogDescription data-testid="text-design-picker-desc">
            Choose a visual style for your project. Colors and fonts will be applied to the generated code.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-2">
          <TabsList className="h-auto p-1 bg-muted/50 rounded-lg flex-wrap gap-1">
            {categories.map(cat => (
              <TabsTrigger
                key={cat}
                value={cat}
                className="text-xs rounded-md px-2.5 py-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                data-testid={`tab-design-category-${cat}`}
              >
                {CATEGORY_LABELS[cat] || cat}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-40 rounded-md" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filtered.map(preset => {
              const isSelected = preset.id === selectedPresetId;
              return (
                <Card
                  key={preset.id}
                  className={`overflow-visible cursor-pointer hover-elevate active-elevate-2 transition-all ${isSelected ? "ring-2 ring-primary" : ""}`}
                  onClick={() => onSelectPreset(preset)}
                  data-testid={`card-design-preset-${preset.id}`}
                >
                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-foreground" data-testid={`text-preset-name-${preset.id}`}>
                        {preset.name}
                      </h3>
                      {isSelected && (
                        <div className="flex items-center justify-center w-5 h-5 rounded-full bg-primary">
                          <Check className="h-3 w-3 text-primary-foreground" />
                        </div>
                      )}
                    </div>

                    <div className="flex gap-1" data-testid={`colors-preset-${preset.id}`}>
                      {Object.entries(preset.palette).map(([key, color]) => (
                        <div
                          key={key}
                          className="h-6 flex-1 rounded-sm first:rounded-l-md last:rounded-r-md"
                          style={{ backgroundColor: color as string }}
                          title={`${key}: ${color}`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Type className="h-3 w-3 text-muted-foreground" />
                      <span className="text-[10px] text-muted-foreground" data-testid={`text-fonts-${preset.id}`}>
                        {preset.fontPairing.heading} / {preset.fontPairing.body}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-2" data-testid={`text-preset-desc-${preset.id}`}>
                      {preset.description}
                    </p>

                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0" data-testid={`badge-preset-style-${preset.id}`}>
                        {preset.category}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0" data-testid={`badge-preset-radius-${preset.id}`}>
                        {preset.borderRadius}
                      </Badge>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2 mt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-design-cancel">
            Cancel
          </Button>
          <Button
            onClick={() => onOpenChange(false)}
            disabled={!selectedPresetId}
            data-testid="button-design-apply"
          >
            Apply Style
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
