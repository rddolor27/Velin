"use client";

import { useCallback, useState } from "react";
import { Images } from "lucide-react";
import { toast } from "sonner";

import { usePasteImage } from "@/lib/clipboard";
import { CONVERT_ACCEPT, inspectImage, type ConvertEntry } from "@/lib/image/convert";
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { ToolLanding } from "@/components/shared/tool-landing";
import { ConvertWorkspace } from "./convert-workspace";

const HEIC_NAME = /\.hei[cf]$/i;

/** One message for every file in a batch that couldn't be opened. */
function openFailedMessage(names: string[]): string {
  const what = names.length === 1 ? `"${names[0]}"` : `${names.length} files`;
  // Most browsers can't decode the iPhone's default photo format.
  const heic = names.some((name) => HEIC_NAME.test(name)) ? " This browser can't read HEIC photos." : "";
  return `Couldn't open ${what}.${heic}`;
}

export function ImageConverter() {
  const [entries, setEntries] = useState<ConvertEntry[]>([]);
  const [adding, setAdding] = useState(false);

  const add = useCallback(async (files: File[]) => {
    setAdding(true);
    const added: ConvertEntry[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        added.push(await inspectImage(file));
      } catch {
        failed.push(file.name);
      }
    }
    setEntries((prev) => [...prev, ...added]);
    setAdding(false);
    if (failed.length > 0) toast.error(openFailedMessage(failed));
  }, []);

  const addPasted = useCallback((file: File) => void add([file]), [add]);
  usePasteImage(addPasted);

  if (entries.length === 0) {
    return (
      <ToolLanding
        toolId="convert-image"
        badge="Private, in-browser image conversion"
        title={
          <>
            Lighter images, <span className="italic">same</span> look.
          </>
        }
        description="Convert between JPEG, PNG and WebP, compress photos, and resize them for the web, a whole batch at once. Nothing is uploaded."
      >
        <FileDropZone
          accept={CONVERT_ACCEPT}
          multiple
          busy={adding}
          icon={Images}
          title="Drop images here, or click to browse"
          busyTitle="Reading images…"
          hint="Pick as many as you like, or paste one from your clipboard."
          onFiles={(files) => void add(files)}
        />
      </ToolLanding>
    );
  }

  return (
    <ConvertWorkspace
      entries={entries}
      onEntriesChange={setEntries}
      onAdd={(files) => void add(files)}
      adding={adding}
    />
  );
}
