"use client";

import Link from "next/link";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TOOLS, getTool } from "@/lib/tools";

/** Header menu for jumping between tools; shows the current one as its label. */
export function ToolSwitcher({ currentId }: { currentId?: string }) {
  const current = currentId ? getTool(currentId) : undefined;
  const CurrentIcon = current?.icon ?? LayoutGrid;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5">
          <CurrentIcon className="text-brand" />
          {current?.name ?? "All tools"}
          <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuItem asChild>
          <Link href="/">
            <LayoutGrid />
            All tools
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {TOOLS.map(({ id, href, name, summary, icon: Icon }) => (
          <DropdownMenuItem key={id} asChild>
            <Link href={href} className="items-start gap-2.5 py-1.5">
              <Icon className="mt-0.5 text-brand" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{name}</span>
                <span className="block text-xs text-muted-foreground">{summary}</span>
              </span>
              {id === currentId && <Check className="mt-0.5" />}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
