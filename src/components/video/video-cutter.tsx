"use client";

import { useCallback, useEffect, useState } from "react";
import { Film } from "lucide-react";
import { toast } from "sonner";

import { MEDIA_ACCEPT, MediaSession, UnsupportedMediaError } from "@/lib/video/media";
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { ToolLanding } from "@/components/shared/tool-landing";
import { CutterWorkspace } from "./cutter-workspace";

export interface MediaSource {
  /** Changes for every opened file; keys the workspace so its state resets. */
  id: number;
  file: File;
  session: MediaSession;
  /** Object URL the preview player reads the file from. */
  url: string;
}

let nextId = 1;

export function VideoCutter() {
  const [source, setSource] = useState<MediaSource | null>(null);
  const [busy, setBusy] = useState(false);

  // A source holds open decoders and an object URL; release both when it's replaced.
  useEffect(() => {
    if (!source) return;
    return () => {
      source.session.dispose();
      URL.revokeObjectURL(source.url);
    };
  }, [source]);

  const open = useCallback(async (file: File) => {
    setBusy(true);
    try {
      const session = await MediaSession.open(file);
      setSource({ id: nextId++, file, session, url: URL.createObjectURL(file) });
    } catch (err) {
      console.error(err);
      toast.error(
        err instanceof UnsupportedMediaError ? err.message : "Couldn't open that file.",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  if (!source) {
    return (
      <ToolLanding
        toolId="cut-video"
        badge="Private, in-browser video cutting"
        title={
          <>
            Cut a video down to the part that <span className="italic">matters</span>.
          </>
        }
        description="Trim to the exact frame, drop or keep the sound, or pull out just the audio. MP4 cuts copy the original video untouched, and your file never leaves this tab."
      >
        <FileDropZone
          accept={MEDIA_ACCEPT}
          busy={busy}
          icon={Film}
          title="Drop a video or audio file, or click to browse"
          busyTitle="Reading the file…"
          hint="MP4, WebM, MOV and MKV, plus MP3, M4A, WAV, Ogg and FLAC."
          onFiles={([file]) => void open(file)}
        />
      </ToolLanding>
    );
  }

  return <CutterWorkspace key={source.id} source={source} onOpen={open} busy={busy} />;
}
