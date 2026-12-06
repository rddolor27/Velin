"use client";

import { useImperativeHandle, useRef, useState } from "react";
import { FileUp, LoaderCircle, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface FileDropZoneHandle {
  /** Open the system file picker, e.g. from a header button. */
  open: () => void;
}

interface FileDropZoneProps {
  /** Passed to the hidden input's `accept` attribute. */
  accept: string;
  multiple?: boolean;
  busy?: boolean;
  icon?: LucideIcon;
  title: string;
  busyTitle?: string;
  hint?: string;
  onFiles: (files: File[]) => void;
  className?: string;
  ref?: React.Ref<FileDropZoneHandle>;
}

/** Click-or-drop card that hands picked files to the tool. Nothing is uploaded. */
export function FileDropZone({
  accept,
  multiple = false,
  busy = false,
  icon: Icon = FileUp,
  title,
  busyTitle = "Opening…",
  hint,
  onFiles,
  className,
  ref,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  useImperativeHandle(ref, () => ({ open: () => inputRef.current?.click() }), []);

  const deliver = (list: FileList | null | undefined) => {
    const files = Array.from(list ?? []);
    if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          deliver(e.target.files);
          e.target.value = ""; // allow picking the same file again
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          // dragleave also fires when the pointer crosses onto a child element.
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          deliver(e.dataTransfer.files);
        }}
        className={cn(
          "group flex w-full flex-col items-center gap-4 rounded-2xl border-2 border-dashed bg-background/60 px-8 py-14 shadow-sm backdrop-blur transition-colors disabled:cursor-progress",
          dragging
            ? "border-brand bg-brand/5"
            : "border-border hover:border-brand/60 hover:bg-background/80",
          className,
        )}
      >
        {busy ? (
          <LoaderCircle className="h-10 w-10 animate-spin text-brand" />
        ) : (
          <Icon className="h-10 w-10 text-muted-foreground transition-colors group-hover:text-brand" />
        )}
        <div className="space-y-1">
          <p className="text-lg font-medium">{busy ? busyTitle : title}</p>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </div>
      </button>
    </>
  );
}
