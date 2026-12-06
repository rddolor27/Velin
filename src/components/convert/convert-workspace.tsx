"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { downloadBlob, downloadBytes } from "@/lib/download";
import { formatBytes, uniqueName } from "@/lib/file-name";
import {
  CONVERT_ACCEPT,
  UnsupportedFormatError,
  canEncode,
  convertImage,
  type ConvertEntry,
  type ConvertResult,
} from "@/lib/image/convert";
import { IMAGE_FORMATS, convertedName, sizeChange, type ImageFormat } from "@/lib/image/formats";
import { createZip } from "@/lib/zip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { FileInput, type FileInputHandle } from "@/components/shared/file-input";
import { ToolHeader } from "@/components/shared/tool-header";

/** Wait until the browser has painted, so the busy state shows before heavy work. */
const nextPaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

const FORMAT_IDS = Object.keys(IMAGE_FORMATS) as ImageFormat[];

const FORMAT_HINTS: Record<ImageFormat, string> = {
  jpeg: "Small, and opens anywhere. Transparent areas get a solid background.",
  png: "Lossless and keeps transparency, but files are larger.",
  webp: "Smaller than JPEG at the same quality, and keeps transparency.",
};

const SIZE_PRESETS = [3840, 1920, 1280, 800];
const MIN_SIDE = 16;
const MAX_SIDE = 16384;

/** The typed longest side, or null if it isn't a usable size. */
function parseSide(text: string): number | null {
  const value = Number(text.trim());
  return Number.isInteger(value) && value >= MIN_SIDE && value <= MAX_SIDE ? value : null;
}

interface BatchProgress {
  done: number;
  total: number;
  /** The image being converted right now. */
  activeId: string | null;
}

interface Props {
  entries: ConvertEntry[];
  onEntriesChange: (update: (entries: ConvertEntry[]) => ConvertEntry[]) => void;
  onAdd: (files: File[]) => void;
  adding: boolean;
}

export function ConvertWorkspace({ entries, onEntriesChange, onAdd, adding }: Props) {
  const [format, setFormat] = useState<ImageFormat>("jpeg");
  const [quality, setQuality] = useState(80);
  const [resize, setResize] = useState(false);
  const [sideText, setSideText] = useState("1920");
  const [background, setBackground] = useState("#ffffff");
  const [webpSupported, setWebpSupported] = useState(true);
  /** Results by entry id. They only hold for the settings that made them. */
  const [results, setResults] = useState<Record<string, ConvertResult>>({});
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const pickerRef = useRef<FileInputHandle>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void canEncode("webp").then(setWebpSupported);
  }, []);

  /** Wrap a setter so changing that setting drops results made with the old one. */
  const changeSetting =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setResults({});
    };
  const changeFormat = changeSetting(setFormat);
  const changeQuality = changeSetting(setQuality);
  const changeResize = changeSetting(setResize);
  const changeSide = changeSetting(setSideText);
  const changeBackground = changeSetting(setBackground);

  const info = IMAGE_FORMATS[format];
  const maxSide = resize ? parseSide(sideText) : null;
  const sideInvalid = resize && maxSide === null;
  const converting = progress !== null;
  const allConverted = entries.every((e) => results[e.id]);
  const totalBefore = entries.reduce((n, e) => n + e.file.size, 0);
  const totalAfter = entries.reduce((n, e) => n + (results[e.id]?.blob.size ?? 0), 0);

  const saveOne = (entry: ConvertEntry, result: ConvertResult) =>
    downloadBlob(result.blob, convertedName(entry.file.name, format));

  const save = async (items: { entry: ConvertEntry; result: ConvertResult }[]) => {
    const before = items.reduce((n, { entry }) => n + entry.file.size, 0);
    const after = items.reduce((n, { result }) => n + result.blob.size, 0);
    const change = sizeChange(before, after);
    if (items.length === 1) {
      saveOne(items[0].entry, items[0].result);
      toast.success(`Saved as ${info.label}: ${formatBytes(before)} → ${formatBytes(after)} (${change}).`);
      return;
    }
    const taken = new Set<string>();
    const names = items.map(({ entry }) => uniqueName(convertedName(entry.file.name, format), taken));
    const files = await Promise.all(
      items.map(async ({ result }, i) => ({
        name: names[i],
        data: new Uint8Array(await result.blob.arrayBuffer()),
      })),
    );
    downloadBytes(createZip(files), "converted-images.zip", "application/zip");
    toast.success(
      `Saved ${items.length} images as a ZIP: ${formatBytes(before)} → ${formatBytes(after)} (${change}).`,
    );
  };

  const convertAll = async () => {
    if (sideInvalid) return;
    const controller = new AbortController();
    abortRef.current = controller;
    const options = { format, quality: quality / 100, maxSide, background };
    const done = { ...results };
    const failed: string[] = [];
    const total = entries.length;
    setProgress({ done: 0, total, activeId: null });
    try {
      await nextPaint();
      for (const [index, entry] of entries.entries()) {
        if (controller.signal.aborted) break;
        if (!done[entry.id]) {
          setProgress({ done: index, total, activeId: entry.id });
          try {
            done[entry.id] = await convertImage(entry.file, options);
            setResults({ ...done });
          } catch (err) {
            // Every image would fail the same way; stop at the first.
            if (err instanceof UnsupportedFormatError) throw err;
            console.error(err);
            failed.push(entry.file.name);
          }
        }
        setProgress({ done: index + 1, total, activeId: null });
      }
      if (controller.signal.aborted) {
        toast("Conversion canceled.");
        return;
      }
      if (failed.length > 0) {
        toast.error(
          failed.length === 1
            ? `Couldn't convert "${failed[0]}".`
            : `Couldn't convert ${failed.length} images.`,
        );
      }
      const converted = entries.filter((e) => done[e.id]);
      if (converted.length > 0) await save(converted.map((entry) => ({ entry, result: done[entry.id] })));
    } catch (err) {
      toast.error((err as Error)?.message || "Couldn't convert these images.");
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh">
      <ToolHeader toolId="convert-image">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => pickerRef.current?.open()}
          disabled={adding || converting}
        >
          <ImagePlus />
          Add images
        </Button>
        {converting && (
          <Button variant="outline" size="sm" onClick={() => abortRef.current?.abort()}>
            <X />
            Cancel
          </Button>
        )}
        <Button size="sm" onClick={convertAll} disabled={converting || adding || sideInvalid}>
          {converting ? <LoaderCircle className="animate-spin" /> : <Download />}
          {progress
            ? `Converting ${Math.min(progress.done + 1, progress.total)}/${progress.total}`
            : allConverted
              ? "Download"
              : "Convert & download"}
        </Button>
      </ToolHeader>

      <FileInput ref={pickerRef} accept={CONVERT_ACCEPT} multiple onFiles={onAdd} />

      <div className="relative flex flex-1 flex-col border-t md:min-h-0 md:flex-row">
        {progress && (
          <Progress
            value={(progress.done / progress.total) * 100}
            aria-label="Conversion progress"
            className="absolute inset-x-0 top-0 z-20 h-0.5 rounded-none bg-transparent"
          />
        )}

        <main className="flex-1 bg-muted/40 md:overflow-y-auto">
          <div className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {entries.length} {entries.length === 1 ? "image" : "images"} ·{" "}
                {formatBytes(totalBefore)}
                {allConverted && (
                  <>
                    {" "}
                    → {formatBytes(totalAfter)} ({sizeChange(totalBefore, totalAfter)})
                  </>
                )}
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEntriesChange(() => [])}
                disabled={converting}
              >
                Clear all
              </Button>
            </div>

            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {entries.map((entry) => (
                <ImageCard
                  key={entry.id}
                  entry={entry}
                  result={results[entry.id]}
                  active={progress?.activeId === entry.id}
                  disabled={converting}
                  onRemove={() => onEntriesChange((prev) => prev.filter((e) => e.id !== entry.id))}
                  onDownload={(result) => saveOne(entry, result)}
                />
              ))}
            </ul>

            <FileDropZone
              accept={CONVERT_ACCEPT}
              multiple
              busy={adding}
              icon={ImagePlus}
              title="Add more images"
              busyTitle="Reading images…"
              onFiles={onAdd}
              className="py-8"
            />
          </div>
        </main>

        <aside className="w-full shrink-0 space-y-6 border-t bg-background p-5 md:w-80 md:overflow-y-auto md:border-l md:border-t-0">
          <section className="space-y-2">
            <h2 className="text-sm font-medium">Format</h2>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              spacing={0}
              value={format}
              onValueChange={(v) => v && changeFormat(v as ImageFormat)}
              disabled={converting}
              aria-label="Output format"
              className="w-full"
            >
              {FORMAT_IDS.map((id) => (
                <ToggleGroupItem
                  key={id}
                  value={id}
                  disabled={id === "webp" && !webpSupported}
                  className="flex-1"
                >
                  {IMAGE_FORMATS[id].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">
              {FORMAT_HINTS[format]}
              {!webpSupported && " This browser can't save WebP."}
            </p>
          </section>

          {info.lossy && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium">Quality</h2>
                <span className="text-sm tabular-nums text-muted-foreground">{quality}</span>
              </div>
              <Slider
                min={1}
                max={100}
                step={1}
                value={[quality]}
                onValueChange={([v]) => changeQuality(v)}
                disabled={converting}
                aria-label="Quality"
              />
              <p className="text-xs text-muted-foreground">
                Lower makes smaller files. Around 80, most photos look the same as the original.
              </p>
            </section>
          )}

          <section className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="resize">Resize</Label>
                <p className="text-xs text-muted-foreground">
                  Shrink to a longest side. Smaller images keep their size.
                </p>
              </div>
              <Switch
                id="resize"
                checked={resize}
                onCheckedChange={changeResize}
                disabled={converting}
              />
            </div>
            {resize && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Input
                    value={sideText}
                    onChange={(e) => changeSide(e.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label="Longest side in pixels"
                    aria-invalid={sideInvalid || undefined}
                    disabled={converting}
                    className="w-24 tabular-nums"
                  />
                  <span className="text-sm text-muted-foreground">px, longest side</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SIZE_PRESETS.map((side) => (
                    <Button
                      key={side}
                      variant={maxSide === side ? "secondary" : "outline"}
                      size="xs"
                      onClick={() => changeSide(String(side))}
                      disabled={converting}
                      className="tabular-nums"
                    >
                      {side}
                    </Button>
                  ))}
                </div>
                {sideInvalid && (
                  <p className="text-xs text-destructive">
                    Enter a whole number from {MIN_SIDE} to {MAX_SIDE}.
                  </p>
                )}
              </div>
            )}
          </section>

          {!info.alpha && (
            <section className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="background">Background</Label>
                <p className="text-xs text-muted-foreground">
                  Fills transparent areas, which {info.label} can&apos;t keep.
                </p>
              </div>
              <input
                id="background"
                type="color"
                value={background}
                onChange={(e) => changeBackground(e.target.value)}
                disabled={converting}
                className="h-8 w-11 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </section>
          )}

          <p className="border-t pt-4 text-xs text-muted-foreground">
            Converted images leave out camera details, location and other metadata.
          </p>
        </aside>
      </div>
    </div>
  );
}

interface ImageCardProps {
  entry: ConvertEntry;
  result: ConvertResult | undefined;
  /** Being converted right now. */
  active: boolean;
  disabled: boolean;
  onRemove: () => void;
  onDownload: (result: ConvertResult) => void;
}

function ImageCard({ entry, result, active, disabled, onRemove, onDownload }: ImageCardProps) {
  const { file } = entry;
  const smaller = result !== undefined && result.blob.size < file.size;

  return (
    <li className="overflow-hidden rounded-xl border bg-background shadow-sm">
      <div className="relative aspect-[4/3] bg-muted/60">
        <div className="absolute inset-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={entry.thumbnail}
            alt=""
            draggable={false}
            className="velin-checker absolute inset-0 m-auto max-h-full max-w-full shadow-sm"
          />
        </div>
        {active && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <LoaderCircle className="h-6 w-6 animate-spin text-brand" />
          </div>
        )}
        <Button
          variant="secondary"
          size="icon-xs"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Remove ${file.name}`}
          className="absolute right-1.5 top-1.5 bg-background/80 backdrop-blur"
        >
          <X />
        </Button>
      </div>
      <div className="space-y-0.5 p-3">
        <p className="truncate text-sm font-medium" title={file.name}>
          {file.name}
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {entry.width}×{entry.height} · {formatBytes(file.size)}
        </p>
        {result && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs tabular-nums">
              → {result.width}×{result.height} · {formatBytes(result.blob.size)}{" "}
              <span
                className={cn(
                  "font-medium",
                  smaller ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400",
                )}
              >
                {sizeChange(file.size, result.blob.size)}
              </span>
            </p>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onDownload(result)}
              aria-label={`Download the converted ${file.name}`}
              className="-my-1"
            >
              <Download />
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
