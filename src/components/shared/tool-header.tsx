import Link from "next/link";

import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { ToolSwitcher } from "./tool-switcher";

interface ToolHeaderProps {
  /** The active tool's id from `lib/tools`; omit on the hub to hide the switcher. */
  toolId?: string;
  /** Tool actions, rendered before the theme toggle. */
  children?: React.ReactNode;
  className?: string;
}

/** Shared top bar: wordmark home link, tool switcher, actions, theme toggle. */
export function ToolHeader({ toolId, children, className }: ToolHeaderProps) {
  return (
    <header className={cn("z-10 flex items-center gap-2 px-4 py-3 sm:px-6", className)}>
      <Link href="/" className="font-serif text-2xl font-semibold tracking-tight">
        Velin
      </Link>
      {toolId && (
        <>
          <span aria-hidden className="text-lg text-muted-foreground/40">
            /
          </span>
          <ToolSwitcher currentId={toolId} />
        </>
      )}
      <div className="ml-auto flex items-center gap-2">
        {children}
        <ThemeToggle />
      </div>
    </header>
  );
}
