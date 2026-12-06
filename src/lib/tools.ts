import { FilePen, type LucideIcon } from "lucide-react";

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
];

export function getTool(id: string): ToolInfo | undefined {
  return TOOLS.find((tool) => tool.id === id);
}
