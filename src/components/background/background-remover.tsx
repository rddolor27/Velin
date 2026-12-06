"use client";

import { useCallback, useEffect, useState } from "react";
import { ImageUp } from "lucide-react";
import { toast } from "sonner";

import { usePasteImage } from "@/lib/clipboard";
import { decodeImage, readPixels } from "@/lib/image/canvas";
import type { PixelBuffer } from "@/lib/image/color-key";
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { ToolLanding } from "@/components/shared/tool-landing";
import { RemoverWorkspace } from "./remover-workspace";

/**
 * Editing runs on a reduced copy so sliders stay responsive; the download is
 * re-processed from the full-resolution bitmap.
 */
const PREVIEW_PIXELS = 2_000_000;

const IMAGE_NAME = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;

export interface ImageSource {
  /** Changes for every opened image; keys the workspace so its state resets. */
  id: number;
  file: File;
  bitmap: ImageBitmap;
  preview: PixelBuffer;
}

let nextId = 1;

export function BackgroundRemover() {
  const [source, setSource] = useState<ImageSource | null>(null);
  const [busy, setBusy] = useState(false);

  // Bitmaps hold decoded pixels outside the JS heap; free each one when replaced.
  useEffect(() => () => source?.bitmap.close(), [source]);

  const open = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/") && !IMAGE_NAME.test(file.name)) {
      toast.error("That doesn't look like an image.");
      return;
    }
    setBusy(true);
    try {
      const bitmap = await decodeImage(file);
      const preview = readPixels(bitmap, PREVIEW_PIXELS);
      setSource({ id: nextId++, file, bitmap, preview });
    } catch {
      toast.error("Couldn't read that image.");
    } finally {
      setBusy(false);
    }
  }, []);

  usePasteImage(open);

  if (!source) {
    return (
      <ToolLanding
        toolId="remove-background"
        badge="Private, in-browser background removal"
        title={
          <>
            Make any solid background <span className="italic">disappear</span>.
          </>
        }
        description="Logos, product shots, screenshots, signatures — Velin keys out the background color and hands you a transparent PNG. Your image never leaves this tab."
      >
        <FileDropZone
          accept="image/*"
          busy={busy}
          icon={ImageUp}
          title="Drop an image here, or click to browse"
          hint="PNG, JPG, WebP and more — or paste one from your clipboard."
          onFiles={([file]) => void open(file)}
        />
      </ToolLanding>
    );
  }

  return <RemoverWorkspace key={source.id} source={source} onOpen={open} busy={busy} />;
}
