"use client";

import dynamic from "next/dynamic";

// PDF.js touches window/worker at import time, so the editor must be client-only.
// ssr: false is only allowed in a client module, hence this tiny wrapper.
export const EditorLoader = dynamic(() => import("./editor").then((m) => m.Editor), {
  ssr: false,
});
