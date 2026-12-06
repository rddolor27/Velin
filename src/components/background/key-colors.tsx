"use client";

import { Plus, X } from "lucide-react";

import { parseHex, toHex, type RGB } from "@/lib/image/color";
import { Button } from "@/components/ui/button";

const WHITE: RGB = { r: 255, g: 255, b: 255 };

/** Editable chips for the colors being keyed out. */
export function KeyColors({
  colors,
  onChange,
}: {
  colors: RGB[];
  onChange: (colors: RGB[]) => void;
}) {
  const replace = (index: number, hex: string) => {
    const rgb = parseHex(hex);
    if (rgb) onChange(colors.map((c, i) => (i === index ? rgb : c)));
  };

  return (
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
      <Button
        variant="outline"
        size="sm"
        // Start from the last color: an extra key is usually a nearby shade.
        onClick={() => onChange([...colors, colors[colors.length - 1] ?? WHITE])}
      >
        <Plus />
        Add
      </Button>
    </div>
  );
}
