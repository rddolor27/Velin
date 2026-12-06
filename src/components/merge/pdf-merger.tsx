"use client";

import { useCallback, useState } from "react";
import { Files } from "lucide-react";
import { toast } from "sonner";

import { usePasteImage } from "@/lib/clipboard";
import { EncryptedPdfError } from "@/lib/pdf/merge";
import {
  MERGE_ACCEPT,
  UnsupportedFileError,
  inspectFile,
  pdfThumbnail,
  type MergeEntry,
} from "@/lib/pdf/merge-input";
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { ToolLanding } from "@/components/shared/tool-landing";
import { MergeWorkspace } from "./merge-workspace";

export function PdfMerger() {
  const [entries, setEntries] = useState<MergeEntry[]>([]);
  const [adding, setAdding] = useState(false);

  const add = useCallback(async (files: File[]) => {
    setAdding(true);
    const added: MergeEntry[] = [];
    for (const file of files) {
      try {
        added.push(await inspectFile(file));
      } catch (err) {
        const known = err instanceof EncryptedPdfError || err instanceof UnsupportedFileError;
        if (!known) console.error(err);
        toast.error(known ? (err as Error).message : `Couldn't read "${file.name}".`);
      }
    }
    setEntries((prev) => [...prev, ...added]);
    setAdding(false);

    // Page thumbnails fill in once the list is showing.
    for (const entry of added) {
      if (entry.kind !== "pdf") continue;
      pdfThumbnail(entry.file)
        .then((thumbnail) =>
          setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, thumbnail } : e))),
        )
        .catch(() => {}); // the card keeps its file icon
    }
  }, []);

  const addPasted = useCallback((file: File) => void add([file]), [add]);
  usePasteImage(addPasted);

  if (entries.length === 0) {
    return (
      <ToolLanding
        toolId="merge-pdf"
        badge="Private, in-browser PDF merging"
        title={
          <>
            Many files in, <span className="italic">one</span> PDF out.
          </>
        }
        description="Combine PDFs and images in any order, take only the pages you need, and download a single PDF. Nothing is uploaded."
      >
        <FileDropZone
          accept={MERGE_ACCEPT}
          multiple
          busy={adding}
          icon={Files}
          title="Drop PDFs or images here, or click to browse"
          busyTitle="Reading files…"
          hint="Pick several at once — you can reorder them next."
          onFiles={(files) => void add(files)}
        />
      </ToolLanding>
    );
  }

  return (
    <MergeWorkspace
      entries={entries}
      onEntriesChange={setEntries}
      onAdd={(files) => void add(files)}
      adding={adding}
    />
  );
}
