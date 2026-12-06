import { Lock } from "lucide-react";

import { ToolHeader } from "./tool-header";

interface ToolLandingProps {
  toolId: string;
  /** Short line in the pill above the headline. */
  badge: string;
  title: React.ReactNode;
  description: React.ReactNode;
  /** Extra header actions. */
  actions?: React.ReactNode;
  /** The tool's drop zone, and anything that belongs under it. */
  children: React.ReactNode;
}

/** A tool's empty state: header, headline, and a place to drop a file. */
export function ToolLanding({ toolId, badge, title, description, actions, children }: ToolLandingProps) {
  return (
    <div className="velin-landing relative flex min-h-screen flex-col">
      <ToolHeader toolId={toolId}>{actions}</ToolHeader>

      <main className="z-10 flex flex-1 flex-col items-center px-6 pb-20 pt-8 text-center sm:pt-16">
        <span className="mb-5 inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
          <Lock className="h-3 w-3" />
          {badge}
        </span>

        <h1 className="max-w-3xl font-serif text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          {title}
        </h1>

        <p className="mt-6 max-w-xl text-lg text-muted-foreground">{description}</p>

        <div className="mt-10 flex w-full max-w-xl flex-col items-center gap-4">{children}</div>
      </main>

      <footer className="z-10 border-t px-6 py-6 text-center text-sm text-muted-foreground sm:px-10">
        Velin — private, in-browser file tools.
      </footer>
    </div>
  );
}
