"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ImageUp, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { downloadBlob } from "@/lib/download";
import { formatBytes, outputFileName } from "@/lib/file-name";
import { encodePixels, paintPixels, readPixels } from "@/lib/image/canvas";
import type { RGB } from "@/lib/image/color";
import {
  MAX_SOFTNESS,
  MAX_TOLERANCE,
  applyColorKey,
  keyDistances,
  type ColorKeyOptions,
  type KeyMode,
} from "@/lib/image/color-key";
import { detectBackground } from "@/lib/image/detect-background";
import { fitInBox } from "@/lib/image/dimensions";
import { useElementSize } from "@/lib/use-element-size";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FileInput, type FileInputHandle } from "@/components/shared/file-input";
import { ToolHeader } from "@/components/shared/tool-header";
import type { ImageSource } from "./background-remover";
import { KeyColors } from "./key-colors";

/** Wait until the browser has painted, so a busy state shows before heavy work. */
const nextPaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

interface Props {
  source: ImageSource;
  onOpen: (file: File) => void;
  busy: boolean;
}

export function RemoverWorkspace({ source, onOpen, busy }: Props) {
  const { file, bitmap, preview } = source;
  const [detected] = useState(() => detectBackground(preview));
  const [colors, setColors] = useState<RGB[]>(() => (detected ? [detected.color] : []));
  const [tolerance, setTolerance] = useState(15);
  const [softness, setSoftness] = useState(20);
  const [mode, setMode] = useState<KeyMode>("connected");
  const [defringe, setDefringe] = useState(true);
  const [exporting, setExporting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<FileInputHandle>(null);
  const stage = useElementSize(stageRef);
  const display = fitInBox(preview.width, preview.height, stage.width, stage.height);

  const options = useMemo<ColorKeyOptions>(
    () => ({
      colors,
      tolerance: (tolerance / 100) * MAX_TOLERANCE,
      softness: (softness / 100) * MAX_SOFTNESS,
      mode,
      defringe,
    }),
    [colors, tolerance, softness, mode, defringe],
  );

  // Color distances only change with the colors, so slider moves just re-threshold them.
  const distances = useMemo(() => keyDistances(preview, colors), [preview, colors]);

  // Re-key the preview at most once per frame while sliders move.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const frame = requestAnimationFrame(() =>
      paintPixels(canvas, applyColorKey(preview, options, distances)),
    );
    return () => cancelAnimationFrame(frame);
  }, [preview, options, distances]);

  const scaledPreview = preview.width < bitmap.width;

  const download = async () => {
    setExporting(true);
    try {
      await nextPaint();
      const full = scaledPreview ? readPixels(bitmap) : preview;
      const blob = await encodePixels(applyColorKey(full, options));
      downloadBlob(blob, outputFileName(file.name, "no background", "png"));
      if (full.width < bitmap.width) {
        toast.info(`Saved at ${full.width}×${full.height}, the largest size browsers handle reliably.`);
      } else {
        toast.success(`Saved a ${formatBytes(blob.size)} PNG.`);
      }
    } catch (err) {
      toast.error((err as Error)?.message || "Couldn't save the image.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex h-dvh flex-col">
      <ToolHeader toolId="remove-background">
        <Button variant="ghost" size="sm" onClick={() => pickerRef.current?.open()} disabled={busy}>
          <ImageUp />
          New image
        </Button>
        <Button size="sm" onClick={download} disabled={exporting || colors.length === 0}>
          {exporting ? <LoaderCircle className="animate-spin" /> : <Download />}
          Download PNG
        </Button>
      </ToolHeader>

      <FileInput ref={pickerRef} accept="image/*" onFiles={([f]) => onOpen(f)} />

      <div className="flex min-h-0 flex-1 flex-col border-t md:flex-row">
        <main
          ref={stageRef}
          className="relative flex min-h-[45vh] flex-1 items-center justify-center overflow-hidden bg-muted/50 p-6"
        >
          <canvas
            ref={canvasRef}
            aria-label="Preview with the background removed"
            className="velin-checker shadow-lg"
            style={{
              width: display.width,
              height: display.height,
              // Keep small images crisp when they're blown up to fill the stage.
              imageRendering: display.width > preview.width * 2 ? "pixelated" : "auto",
            }}
          />
        </main>

        <aside className="w-full shrink-0 space-y-6 overflow-y-auto border-t bg-background p-5 md:w-80 md:border-l md:border-t-0">
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Background color</h2>
            <KeyColors colors={colors} onChange={setColors} />
            {!detected && (
              <p className="text-xs text-muted-foreground">
                The edges are already transparent — add a color to remove.
              </p>
            )}
            {detected && detected.coverage < 0.5 && (
              <p className="text-xs text-muted-foreground">
                The edges have mixed colors, so this guess may be off. Adjust the color to
                match your background.
              </p>
            )}
          </section>

          <SliderRow
            label="Tolerance"
            hint="How different a color can be and still count as background."
            value={tolerance}
            onChange={setTolerance}
          />
          <SliderRow
            label="Edge softness"
            hint="Fades the border between subject and background."
            value={softness}
            onChange={setSoftness}
          />

          <section className="space-y-2">
            <h2 className="text-sm font-medium">Remove</h2>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              spacing={0}
              value={mode}
              onValueChange={(v) => v && setMode(v as KeyMode)}
              className="w-full"
            >
              <ToggleGroupItem value="connected" className="flex-1">
                Around the subject
              </ToggleGroupItem>
              <ToggleGroupItem value="global" className="flex-1">
                Everywhere
              </ToggleGroupItem>
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">
              {mode === "connected"
                ? "Only background touching the image edges — matching colors inside the subject stay."
                : "Every pixel that matches, including holes inside the subject."}
            </p>
          </section>

          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="defringe">Clean edges</Label>
              <p className="text-xs text-muted-foreground">
                Removes the background&apos;s tint from soft edges.
              </p>
            </div>
            <Switch id="defringe" checked={defringe} onCheckedChange={setDefringe} />
          </div>

          <p className="border-t pt-4 text-xs text-muted-foreground">
            {bitmap.width}×{bitmap.height} px · {formatBytes(file.size)}
            {scaledPreview && (
              <>
                <br />
                Previewing at {preview.width}×{preview.height}; the download is full size.
              </>
            )}
          </p>
        </aside>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">{label}</h2>
        <span className="text-sm tabular-nums text-muted-foreground">{value}</span>
      </div>
      <Slider
        min={0}
        max={100}
        step={1}
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        aria-label={label}
      />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </section>
  );
}
