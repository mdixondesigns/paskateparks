import "server-only";

import sharp from "sharp";

import { MAX_SIDE } from "./photos";

// Same sizes and quality as `pnpm content:photo`; ResponsiveImage asks for these.
export const PUBLIC_WIDTHS = [400, 800, 1200] as const;
const JPEG = { mozjpeg: true, quality: 82 };

const open = (input: Buffer) => sharp(input, { limitInputPixels: 50_000_000 });

/**
 * Re-encode an upload as a plain JPEG. Drops all metadata, including location,
 * and anything hidden in the file. Null if it isn't a JPEG, PNG or WebP image.
 */
export async function cleanPhoto(input: Buffer): Promise<Buffer | null> {
  try {
    const image = open(input);
    const { format } = await image.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp") return null;
    return await image
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg(JPEG)
      .toBuffer();
  } catch {
    return null;
  }
}

export async function publicSizes(input: Buffer): Promise<Array<{ width: number; body: Buffer }>> {
  return Promise.all(
    PUBLIC_WIDTHS.map(async (width) => ({
      width,
      body: await open(input).resize({ width, withoutEnlargement: true }).jpeg(JPEG).toBuffer(),
    })),
  );
}
