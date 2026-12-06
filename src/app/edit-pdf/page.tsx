import type { Metadata } from "next";

import { EditorLoader } from "@/components/editor/editor-loader";

export const metadata: Metadata = {
  title: "PDF Editor",
  description:
    "Remove, reorder, rotate and extract pages, add text, sign and draw — in your browser. Your PDF is never uploaded.",
};

export default function EditPdfPage() {
  return <EditorLoader />;
}
