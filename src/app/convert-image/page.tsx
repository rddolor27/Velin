import type { Metadata } from "next";

import { ImageConverter } from "@/components/convert/image-converter";

export const metadata: Metadata = {
  title: "Convert Image",
  description:
    "Convert images between JPEG, PNG and WebP, compress them, and resize them in your browser. Nothing is uploaded.",
};

export default function ConvertImagePage() {
  return <ImageConverter />;
}
