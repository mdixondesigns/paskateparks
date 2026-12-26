// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { cleanPhoto, publicSizes } from "./photo-process";

const image = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#3FB3B3" } });

describe("cleanPhoto", () => {
  it("removes metadata, including location", async () => {
    const input = await image(300, 200)
      .withExif({
        IFD0: { Make: "Phone" },
        IFD3: { GPSLatitude: "40/1 2/1 3/1", GPSLatitudeRef: "N" },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    expect((await sharp((await cleanPhoto(input))!).metadata()).exif).toBeUndefined();
  });

  it("turns sideways phone photos upright", async () => {
    const input = await image(300, 200).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    expect(await sharp((await cleanPhoto(input))!).metadata()).toMatchObject({
      width: 200,
      height: 300,
    });
  });

  it("shrinks large photos and leaves small ones alone", async () => {
    const big = await image(4000, 1000).png().toBuffer();
    const small = await image(50, 40).webp().toBuffer();
    expect((await sharp((await cleanPhoto(big))!).metadata()).width).toBe(2000);
    expect((await sharp((await cleanPhoto(small))!).metadata()).width).toBe(50);
  });

  it("rejects anything that isn't a JPEG, PNG or WebP", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';
    expect(await cleanPhoto(Buffer.from(svg))).toBeNull();
    expect(await cleanPhoto(Buffer.from("<script>alert(1)</script>"))).toBeNull();
    expect(await cleanPhoto(await image(9, 9).gif().toBuffer())).toBeNull();
  });
});

describe("publicSizes", () => {
  it("makes the three sizes park pages ask for", async () => {
    const sizes = await publicSizes(await image(1600, 900).jpeg().toBuffer());
    const widths = await Promise.all(
      sizes.map(async (s) => (await sharp(s.body).metadata()).width),
    );
    expect(sizes.map((s) => s.width)).toEqual([400, 800, 1200]);
    expect(widths).toEqual([400, 800, 1200]);
  });
});
