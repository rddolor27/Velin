"use client";

import { useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Download, FilePlus2, FileText, GripVertical, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { downloadBytes } from "@/lib/download";
import { formatBytes, outputFileName } from "@/lib/file-name";
import { mergeToPdf, type ImagePageSize } from "@/lib/pdf/merge";
import {
  MERGE_ACCEPT,
  entryPages,
  toMergeSource,
  type MergeEntry,
} from "@/lib/pdf/merge-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { FileInput, type FileInputHandle } from "@/components/shared/file-input";
import { ToolHeader } from "@/components/shared/tool-header";

/** Wait until the browser has painted, so the busy state shows before heavy work. */
const nextPaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

interface Props {
  entries: MergeEntry[];
  onEntriesChange: (update: (entries: MergeEntry[]) => MergeEntry[]) => void;
  onAdd: (files: File[]) => void;
  adding: boolean;
}

export function MergeWorkspace({ entries, onEntriesChange, onAdd, adding }: Props) {
  const [imagePageSize, setImagePageSize] = useState<ImagePageSize>("a4");
  const [merging, setMerging] = useState(false);
  const pickerRef = useRef<FileInputHandle>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const pageLists = entries.map(entryPages);
  const totalPages = pageLists.reduce((sum, pages) => sum + (pages?.length ?? 0), 0);
  const hasInvalid = pageLists.some((pages) => pages === null);
  const hasImages = entries.some((e) => e.kind === "image");

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onEntriesChange((prev) => {
      const from = prev.findIndex((e) => e.id === active.id);
      const to = prev.findIndex((e) => e.id === over.id);
      return arrayMove(prev, from, to);
    });
  };

  const update = (id: string, patch: Partial<MergeEntry>) =>
    onEntriesChange((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const merge = async () => {
    setMerging(true);
    try {
      await nextPaint();
      const sources = [];
      for (const entry of entries) sources.push(await toMergeSource(entry));
      const bytes = await mergeToPdf(sources, imagePageSize);
      downloadBytes(bytes, outputFileName(entries[0].file.name, "merged", "pdf"), "application/pdf");
      toast.success(
        `Merged ${totalPages} ${totalPages === 1 ? "page" : "pages"} into one ${formatBytes(bytes.length)} PDF.`,
      );
    } catch (err) {
      console.error(err);
      toast.error((err as Error)?.message || "Couldn't merge these files.");
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <ToolHeader toolId="merge-pdf">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => pickerRef.current?.open()}
          disabled={adding || merging}
        >
          <FilePlus2 />
          Add files
        </Button>
        <Button
          size="sm"
          onClick={merge}
          disabled={merging || adding || hasInvalid || totalPages === 0}
        >
          {merging ? <LoaderCircle className="animate-spin" /> : <Download />}
          Merge PDF
        </Button>
      </ToolHeader>

      <FileInput ref={pickerRef} accept={MERGE_ACCEPT} multiple onFiles={onAdd} />

      <main className="flex-1 border-t bg-muted/40">
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {entries.length} {entries.length === 1 ? "file" : "files"} · {totalPages}{" "}
              {totalPages === 1 ? "page" : "pages"}
              {hasInvalid ? (
                <span className="text-destructive"> · fix the page ranges marked in red</span>
              ) : (
                <> · drag to reorder</>
              )}
            </p>
            {hasImages && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Image pages</span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  spacing={0}
                  value={imagePageSize}
                  onValueChange={(v) => v && setImagePageSize(v as ImagePageSize)}
                  aria-label="Page size for images"
                >
                  <ToggleGroupItem value="a4">A4</ToggleGroupItem>
                  <ToggleGroupItem value="letter">Letter</ToggleGroupItem>
                  <ToggleGroupItem value="fit">Fit image</ToggleGroupItem>
                </ToggleGroup>
              </div>
            )}
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={entries.map((e) => e.id)} strategy={verticalListSortingStrategy}>
              <ol className="space-y-2">
                {entries.map((entry, index) => (
                  <MergeRow
                    key={entry.id}
                    entry={entry}
                    index={index}
                    invalid={pageLists[index] === null}
                    onPagesChange={(pages) => update(entry.id, { pages })}
                    onRemove={() => onEntriesChange((prev) => prev.filter((e) => e.id !== entry.id))}
                  />
                ))}
              </ol>
            </SortableContext>
          </DndContext>

          <FileDropZone
            accept={MERGE_ACCEPT}
            multiple
            busy={adding}
            icon={FilePlus2}
            title="Add more PDFs or images"
            busyTitle="Reading files…"
            onFiles={onAdd}
            className="py-8"
          />
        </div>
      </main>
    </div>
  );
}

interface MergeRowProps {
  entry: MergeEntry;
  index: number;
  invalid: boolean;
  onPagesChange: (pages: string) => void;
  onRemove: () => void;
}

function MergeRow({ entry, index, invalid, onPagesChange, onRemove }: MergeRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.id,
  });
  const { file } = entry;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-3 rounded-xl border bg-background p-3 shadow-sm",
        isDragging && "relative z-10 shadow-lg",
      )}
    >
      <button
        type="button"
        className="cursor-grab touch-none rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
        aria-label={`Move ${file.name}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
        {index + 1}
      </span>
      <div
        aria-hidden
        className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded border bg-white bg-contain bg-center bg-no-repeat"
        style={entry.thumbnail ? { backgroundImage: `url(${entry.thumbnail})` } : undefined}
      >
        {!entry.thumbnail && <FileText className="h-5 w-5 text-zinc-400" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={file.name}>
          {file.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {entry.kind === "pdf"
            ? `${entry.pageCount} ${entry.pageCount === 1 ? "page" : "pages"}`
            : `${entry.width}×${entry.height} image`}{" "}
          · {formatBytes(file.size)}
        </p>
      </div>
      {entry.kind === "pdf" && entry.pageCount > 1 && (
        <Input
          value={entry.pages}
          onChange={(e) => onPagesChange(e.target.value)}
          placeholder={`All pages`}
          title="Pages to include, like 1-3, 5"
          aria-label={`Pages to include from ${file.name}`}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          spellCheck={false}
          className="h-8 w-28 text-sm sm:w-36"
        />
      )}
      <Button variant="ghost" size="icon" onClick={onRemove} aria-label={`Remove ${file.name}`}>
        <X />
      </Button>
    </li>
  );
}
