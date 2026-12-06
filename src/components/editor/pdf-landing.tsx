"use client";

import { useRef } from "react";
import {
  FileUp,
  Highlighter,
  Lock,
  MousePointerClick,
  PenLine,
  Signature,
  Type,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";

import { useLoadPdf } from "@/lib/use-load-pdf";
import { Button } from "@/components/ui/button";
import { FileDropZone, type FileDropZoneHandle } from "@/components/shared/file-drop-zone";
import { ToolHeader } from "@/components/shared/tool-header";

const FEATURES = [
  { icon: MousePointerClick, title: "Organize pages", body: "Remove, reorder, rotate, and extract pages by dragging thumbnails." },
  { icon: Type, title: "Add text", body: "Click anywhere to type, with font, size, and color controls." },
  { icon: Signature, title: "Sign it", body: "Draw a signature or drop in an image — reuse the ones you save." },
  { icon: PenLine, title: "Draw freehand", body: "A smooth pen for notes, marks, and quick corrections." },
  { icon: Highlighter, title: "Export clean", body: "Download a flattened PDF that's ready to send." },
  { icon: Lock, title: "Private by design", body: "Everything runs in your browser. Your file is never uploaded." },
];

/** The PDF editor's start screen, shown until a document is open. */
export function PdfLanding({ onLoaded }: { onLoaded: (pdf: PDFDocumentProxy) => void }) {
  const { loadFile, busy } = useLoadPdf(onLoaded);
  const dropRef = useRef<FileDropZoneHandle>(null);

  return (
    <div className="velin-landing relative flex min-h-screen flex-col">
      <ToolHeader toolId="edit-pdf">
        <Button variant="ghost" size="sm" onClick={() => dropRef.current?.open()}>
          Open PDF
        </Button>
      </ToolHeader>

      {/* Hero */}
      <main className="z-10 flex flex-1 flex-col items-center px-6 pb-20 pt-8 text-center sm:pt-16">
        <span className="mb-5 inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
          <Lock className="h-3 w-3" />
          Private, in-browser PDF editing
        </span>

        <h1 className="max-w-3xl font-serif text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          Edit your PDFs without <span className="italic">ever</span> giving them away.
        </h1>

        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Remove pages, add text, sign, and draw — all on your machine. Velin never
          uploads your document. Open a file to start.
        </p>

        <FileDropZone
          ref={dropRef}
          accept="application/pdf,.pdf"
          busy={busy}
          icon={FileUp}
          title="Drop a PDF here, or click to browse"
          hint="Works with any PDF on your device."
          onFiles={([file]) => void loadFile(file)}
          className="mt-10 max-w-xl"
        />

        {/* Features */}
        <section className="mt-24 w-full max-w-5xl">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-xl border bg-background/60 p-5 text-left backdrop-blur transition-colors hover:border-brand/50"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy band */}
        <section className="mt-16 w-full max-w-5xl rounded-2xl border bg-background/50 p-8 text-left backdrop-blur sm:p-10">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-semibold">Nothing leaves this tab</h2>
              <p className="mt-1 text-muted-foreground">
                Velin has no backend. Your PDF is read, edited, and saved entirely in your
                browser — so there&apos;s nothing to upload, store, or leak.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="z-10 border-t px-6 py-6 text-center text-sm text-muted-foreground sm:px-10">
        Velin — private, in-browser file tools.
      </footer>
    </div>
  );
}
