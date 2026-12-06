# Velin

Private file tools that run entirely in your browser. Nothing you open ever
leaves your device.

Velin is a suite of client-side tools for PDFs, images, and video. Every
operation runs in the browser tab: no uploads, no servers, no accounts, and no
models or code fetched at runtime.

**Try it:** https://rddolor27.github.io/Velin/

## Tools

| Tool                  | What it does                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------- |
| **PDF Editor**        | Remove, reorder, rotate, and extract pages. Add text, place signatures, and draw freehand. |
| **Merge PDF**         | Combine PDFs and images into one PDF, in any order, keeping only the pages you choose.     |
| **Remove Background** | Key out a solid background color and save a transparent PNG.                               |
| **Convert Image**     | Convert between JPEG, PNG, and WebP, compress, and resize, one image or a whole batch.     |
| **Cut Video**         | Trim video or audio to the exact frame, drop the sound, or extract the audio track.        |

A few details worth knowing:

- **Lossless video cuts.** MP4 and MOV cuts copy the video without re-encoding
  and still end on the exact frame. WebM and MKV cuts are re-encoded.
- **Metadata stays behind.** Converted images leave out camera details,
  location, and other EXIF data.
- **Batches download as one ZIP**, built in the browser.
- **Paste to start.** The image tools and Merge PDF accept images pasted from
  the clipboard.

### Browser support

Velin targets current Chrome, Edge, Firefox, and Safari. Some features depend
on what the browser itself can decode and encode:

- Cut Video uses WebCodecs for the filmstrip and for re-encoding. Copy cuts
  (MP4, MOV, and most audio) work without it.
- Saving WebP needs a browser that can encode it. Where it can't, the option
  is disabled.
- HEIC photos open only in browsers that can decode them (currently Safari).

## Tech

- [Next.js](https://nextjs.org) (App Router, static export) + TypeScript
- [Tailwind CSS](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com)
- [PDF.js](https://mozilla.github.io/pdf.js/) for rendering, [pdf-lib](https://pdf-lib.js.org) for writing PDFs
- [Mediabunny](https://mediabunny.dev) for reading, cutting, and writing video and audio
- Canvas 2D for image processing
- [Zustand](https://zustand-demo.pmnd.rs), [dnd-kit](https://dndkit.com), and [Vitest](https://vitest.dev)

## Getting started

```bash
pnpm install
pnpm dev
```

Then open the local URL printed in the terminal.

## Scripts

```bash
pnpm dev     # start the dev server
pnpm build   # static export to out/
pnpm test    # run the test suite
pnpm lint    # lint
```

Pushing to `main` builds the static export and publishes it to GitHub Pages.

## How it works

- **PDFs.** PDF.js renders each page to a canvas for display. Edits are kept as
  an annotation layer (text, signatures, ink) in points relative to the
  unrotated page, so zoom and rotation never change stored data. On export,
  pdf-lib copies the retained pages in order, applies rotation, and draws the
  annotations, producing a fresh PDF. Merging uses the same page copying, and
  embeds images as pages.
- **Images.** Files are decoded with `createImageBitmap`, which honours EXIF
  orientation. They are processed on a canvas and re-encoded with
  `canvas.toBlob`. Background removal gives each pixel an alpha value based on
  its color distance from the key colors. It can flood-fill from the edges and
  remove the background's tint from soft edges.
- **Video.** Mediabunny reads the container in the browser and makes the cut
  with its conversion API. It copies packets where the output format allows,
  and otherwise re-encodes through WebCodecs.

## License

MIT
