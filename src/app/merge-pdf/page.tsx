import type { Metadata } from "next";

import { PdfMerger } from "@/components/merge/pdf-merger";

export const metadata: Metadata = {
  title: "Merge PDF",
  description:
    "Combine PDFs and images into one PDF in your browser, in any order and with only the pages you need. Nothing is uploaded.",
};

export default function MergePdfPage() {
  return <PdfMerger />;
}
