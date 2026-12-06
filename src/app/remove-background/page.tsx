import type { Metadata } from "next";

import { BackgroundRemover } from "@/components/background/background-remover";

export const metadata: Metadata = {
  title: "Remove Background",
  description:
    "Make an image's background transparent in your browser — logos, product shots, screenshots. Your image is never uploaded.",
};

export default function RemoveBackgroundPage() {
  return <BackgroundRemover />;
}
