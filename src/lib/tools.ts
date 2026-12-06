import { Eraser, FilePen, Files, Images, Scissors, type LucideIcon } from "lucide-react";

export type ToolCategory = "PDF" | "Image" | "Video";

export interface ToolInfo {
  id: string;
  /** Route path without the base path; next/link adds that and the trailing slash. */
  href: string;
  name: string;
  /** One line, for the tool switcher. */
  summary: string;
  /** A sentence or two, for the hub card. */
  description: string;
  category: ToolCategory;
  icon: LucideIcon;
}

/** Every tool in the suite, in hub order. Each runs entirely in the browser. */
export const TOOLS: ToolInfo[] = [
  {
    id: "edit-pdf",
    href: "/edit-pdf",
    name: "PDF Editor",
    summary: "Organize pages, add text, sign and draw",
    description:
      "Remove, reorder, rotate and extract pages. Add text, place signatures, and draw freehand.",
    category: "PDF",
    icon: FilePen,
  },
  {
    id: "merge-pdf",
    href: "/merge-pdf",
    name: "Merge PDF",
    summary: "Combine PDFs and images into one PDF",
    description:
      "Put PDFs and images in any order, keep only the pages you need, and save them as a single PDF.",
    category: "PDF",
    icon: Files,
  },
  {
    id: "remove-background",
    href: "/remove-background",
    name: "Remove Background",
    summary: "Make a solid background transparent",
    description:
      "Key out the background color of logos, product shots and screenshots, and save a transparent PNG.",
    category: "Image",
    icon: Eraser,
  },
  {
    id: "convert-image",
    href: "/convert-image",
    name: "Convert Image",
    summary: "Convert, compress and resize images",
    description:
      "Switch between JPEG, PNG and WebP, shrink file sizes, and resize for the web, one image or a whole batch.",
    category: "Image",
    icon: Images,
  },
  {
    id: "cut-video",
    href: "/cut-video",
    name: "Cut Video",
    summary: "Trim video and audio to the part you need",
    description:
      "Trim to the exact frame, keep or drop the sound, or extract the audio. MP4 cuts copy the video without re-encoding.",
    category: "Video",
    icon: Scissors,
  },
];

export function getTool(id: string): ToolInfo | undefined {
  return TOOLS.find((tool) => tool.id === id);
}
