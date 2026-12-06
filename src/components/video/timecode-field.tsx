"use client";

import { useState } from "react";

import { formatTimecode, parseTimecode } from "@/lib/video/time";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TimecodeFieldProps {
  id: string;
  label: string;
  /** Seconds. */
  value: number;
  onCommit: (seconds: number) => void;
}

/**
 * A time you can type — "1:02.5", "62.5" or "1:02:03". Applies on Enter or when
 * focus leaves; Esc or unreadable text puts the current value back.
 */
export function TimecodeField({ id, label, value, onCommit }: TimecodeFieldProps) {
  // The text being typed; null shows the live value, so drags update the field.
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parseTimecode(draft) === null;

  const commit = () => {
    if (draft === null) return;
    const seconds = parseTimecode(draft);
    if (seconds !== null) onCommit(seconds);
    setDraft(null);
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        value={draft ?? formatTimecode(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
        aria-invalid={invalid || undefined}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        className="tabular-nums"
      />
    </div>
  );
}
