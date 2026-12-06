import type { Metadata } from "next";

import { VideoCutter } from "@/components/video/video-cutter";

export const metadata: Metadata = {
  title: "Cut Video",
  description:
    "Trim video and audio to the exact frame in your browser, drop or extract the sound, and save without re-encoding. Your file is never uploaded.",
};

export default function CutVideoPage() {
  return <VideoCutter />;
}
