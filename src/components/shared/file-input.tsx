"use client";

import { useImperativeHandle, useRef } from "react";

export interface FileInputHandle {
  /** Open the system file picker. */
  open: () => void;
}

interface FileInputProps {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  ref?: React.Ref<FileInputHandle>;
}

/** A hidden file input that buttons can open through its handle. */
export function FileInput({ accept, multiple = false, onFiles, ref }: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({ open: () => inputRef.current?.click() }), []);

  return (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      multiple={multiple}
      className="hidden"
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        if (files.length > 0) onFiles(files);
        e.target.value = ""; // allow picking the same file again
      }}
    />
  );
}
