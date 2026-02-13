import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Type,
  Palette,
  Box,
  Move,
  Check,
  X,
} from "lucide-react";
import type { SelectedElement } from "@/components/visual-editor-overlay";

interface ElementInspectorProps {
  selectedElement: SelectedElement;
  editingProperty: string | null;
  editValue: string;
  onStartEdit: (property: string, currentValue: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onEditValueChange: (value: string) => void;
}

export function ElementInspector({
  selectedElement,
  editingProperty,
  editValue,
  onStartEdit,
  onConfirm,
  onCancel,
  onEditValueChange,
}: ElementInspectorProps) {
  return (
    <div className="p-3 space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="text-[10px] font-mono">
            {"<"}{selectedElement.tag}{">"}
          </Badge>
          {selectedElement.id && (
            <Badge variant="secondary" className="text-[10px] font-mono">
              #{selectedElement.id}
            </Badge>
          )}
        </div>
        {selectedElement.classes.length > 0 && (
          <div className="flex flex-wrap gap-0.5">
            {selectedElement.classes.slice(0, 5).map((cls, i) => (
              <span key={i} className="text-[10px] text-muted-foreground font-mono bg-muted px-1 rounded">
                .{cls}
              </span>
            ))}
            {selectedElement.classes.length > 5 && (
              <span className="text-[10px] text-muted-foreground">
                +{selectedElement.classes.length - 5} more
              </span>
            )}
          </div>
        )}
      </div>

      <Separator />

      <PropertySection
        title="Content"
        icon={<Type className="w-3.5 h-3.5" />}
      >
        <PropertyRow
          label="Text"
          value={selectedElement.text?.slice(0, 100) || "(empty)"}
          property="textContent"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
        />
      </PropertySection>

      <Separator />

      <PropertySection
        title="Styles"
        icon={<Palette className="w-3.5 h-3.5" />}
      >
        <PropertyRow
          label="Color"
          value={selectedElement.computedStyles?.color || "inherit"}
          property="style.color"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
          isColor
        />
        <PropertyRow
          label="Background"
          value={selectedElement.computedStyles?.backgroundColor || "transparent"}
          property="style.backgroundColor"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
          isColor
        />
        <PropertyRow
          label="Font Size"
          value={selectedElement.computedStyles?.fontSize || "16px"}
          property="style.fontSize"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
        />
      </PropertySection>

      <Separator />

      <PropertySection
        title="Layout"
        icon={<Box className="w-3.5 h-3.5" />}
      >
        <PropertyRow
          label="Padding"
          value={selectedElement.computedStyles?.padding || "0px"}
          property="style.padding"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
        />
        <PropertyRow
          label="Margin"
          value={selectedElement.computedStyles?.margin || "0px"}
          property="style.margin"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
        />
        <PropertyRow
          label="Border Radius"
          value={selectedElement.computedStyles?.borderRadius || "0px"}
          property="style.borderRadius"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
        />
      </PropertySection>

      <Separator />

      <PropertySection
        title="Class"
        icon={<Move className="w-3.5 h-3.5" />}
      >
        <PropertyRow
          label="className"
          value={selectedElement.classes.join(" ") || "(none)"}
          property="className"
          editingProperty={editingProperty}
          editValue={editValue}
          onStartEdit={onStartEdit}
          onConfirm={onConfirm}
          onCancel={onCancel}
          onEditValueChange={onEditValueChange}
        />
      </PropertySection>
    </div>
  );
}

function PropertySection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon}
        {title}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

interface PropertyRowProps {
  label: string;
  value: string;
  property: string;
  editingProperty: string | null;
  editValue: string;
  onStartEdit: (property: string, value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onEditValueChange: (value: string) => void;
  isColor?: boolean;
}

function PropertyRow({
  label,
  value,
  property,
  editingProperty,
  editValue,
  onStartEdit,
  onConfirm,
  onCancel,
  onEditValueChange,
  isColor,
}: PropertyRowProps) {
  const isEditing = editingProperty === property;

  return (
    <div className="flex items-center gap-2 min-h-[28px]">
      <span className="text-[11px] text-muted-foreground w-20 shrink-0">{label}</span>
      {isEditing ? (
        <div className="flex items-center gap-1 flex-1">
          <Input
            value={editValue}
            onChange={(e) => onEditValueChange(e.target.value)}
            className="h-6 text-[11px] font-mono"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") onConfirm();
              if (e.key === "Escape") onCancel();
            }}
            type={isColor ? "text" : "text"}
            data-testid={`input-edit-${property}`}
          />
          {isColor && (
            <input
              type="color"
              value={editValue.startsWith("#") ? editValue : "#000000"}
              onChange={(e) => onEditValueChange(e.target.value)}
              className="w-6 h-6 rounded cursor-pointer border-0 p-0"
            />
          )}
          <Button size="icon" variant="ghost" onClick={onConfirm}>
            <Check className="w-3 h-3" />
          </Button>
          <Button size="icon" variant="ghost" onClick={onCancel}>
            <X className="w-3 h-3" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onStartEdit(property, value)}
          className="flex-1 text-left text-[11px] font-mono truncate px-1.5 py-0.5 rounded hover-elevate"
          data-testid={`button-edit-${property}`}
          aria-label={`Edit ${property}`}
        >
          <span className="flex items-center gap-1.5">
            {isColor && (
              <span
                className="w-3 h-3 rounded-sm border border-border inline-block shrink-0"
                style={{ backgroundColor: value }}
              />
            )}
            <span className="truncate">{value}</span>
          </span>
        </button>
      )}
    </div>
  );
}

export function getPropertyValue(element: SelectedElement, property: string): string {
  if (property === "textContent") return element.text || "";
  if (property === "className") return element.classes.join(" ");
  if (property.startsWith("style.")) {
    const styleProp = property.replace("style.", "");
    return element.computedStyles?.[styleProp] || "";
  }
  return element.attributes?.[property] || "";
}
