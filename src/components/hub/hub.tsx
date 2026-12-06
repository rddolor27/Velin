import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";

import { ToolHeader } from "@/components/shared/tool-header";
import { TOOLS } from "@/lib/tools";

/** The suite's front page: what Velin is, and a card for every tool. */
export function Hub() {
  return (
    <div className="velin-landing relative flex min-h-screen flex-col">
      <ToolHeader />

      <main className="z-10 flex flex-1 flex-col items-center px-6 pb-20 pt-8 text-center sm:pt-16">
        <span className="mb-5 inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
          <Lock className="h-3 w-3" />
          Private by design — nothing is uploaded
        </span>

        <h1 className="max-w-3xl font-serif text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          File tools that <span className="italic">never</span> leave your browser.
        </h1>

        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Work with PDFs, images, and video right on your device. No uploads, no
          accounts, no waiting on a server — pick a tool to start.
        </p>

        <section aria-label="Tools" className="mt-14 w-full max-w-5xl">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map(({ id, href, name, description, category, icon: Icon }) => (
              <li key={id}>
                <Link
                  href={href}
                  className="group flex h-full flex-col rounded-xl border bg-background/60 p-5 text-left backdrop-blur transition-all hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {category}
                    </span>
                  </div>
                  <h2 className="text-lg font-medium">{name}</h2>
                  <p className="mt-1 flex-1 text-sm text-muted-foreground">{description}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
                    Open
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16 w-full max-w-5xl rounded-2xl border bg-background/50 p-8 text-left backdrop-blur sm:p-10">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-semibold">Nothing leaves this tab</h2>
              <p className="mt-1 text-muted-foreground">
                Velin has no backend. Every file is opened, processed, and saved by your
                own browser — so there&apos;s nothing to upload, store, or leak.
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
