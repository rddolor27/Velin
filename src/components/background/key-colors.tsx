"use client";

import { Pipette, Plus, X } from "lucide-react";

import { parseHex, toHex, type RGB } from "@/lib/image/color";
import { Button } from "@/components/ui/button";

/** Whether the next click on the image replaces the colors or adds to them. */
export type PickMode = "replace" | "add";

interface Props {
  colors: RGB[];
  onChange: (colors: RGB[]) => void;
  picking: PickMode | null;
  onPickingChange: (mode: PickMode | null) => void;
}

/** Editable chips for the colors being keyed out, plus eyedropper controls. */
export function KeyColors({ colors, onChange, picking, onPickingChange }: Props) {
  const replace = (index: number, hex: string) => {
    const rgb = parseHex(hex);
    if (rgb) onChange(colors.map((c, i) => (i === index ? rgb : c)));
  };
  const toggle = (mode: PickMode) => onPickingChange(picking === mode ? null : mode);

  return (
    <div className="space-y-2">
      {colors.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {colors.map((color, i) => {
            const hex = toHex(color);
            return (
              <div key={i} className="flex items-center gap-1.5 rounded-md border py-1 pl-1 pr-1">
                <label
                  className="relative h-6 w-6 cursor-pointer overflow-hidden rounded border shadow-sm"
                  style={{ backgroundColor: hex }}
                  title="Change color"
                >
                  <input
                    type="color"
                    value={hex}
                    onChange={(e) => replace(i, e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    aria-label={`Background color ${i + 1}`}
                  />
                </label>
                <span className="font-mono text-xs uppercase">{hex}</span>
                <button
                  type="button"
                  onClick={() => onChange(colors.filter((_, j) => j !== i))}
                  aria-label={`Stop removing ${hex}`}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex gap-2">
        <Button
          variant={picking === "replace" ? "default" : "outline"}
          size="sm"
          aria-pressed={picking === "replace"}
          onClick={() => toggle("replace")}
        >
          <Pipette />
          Pick from image
        </Button>
        <Button
          variant={picking === "add" ? "default" : "outline"}
          size="sm"
          aria-pressed={picking === "add"}
          onClick={() => toggle("add")}
        >
          <Plus />
          Add color
        </Button>
      </div>
    </div>
  );
}
