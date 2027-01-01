import { describe, expect, it } from "vitest";

import { featuredPhoto } from "./featured-photo";

const photo = (n: number, altText: string | null = null) => ({
  storagePath: `parks/fdr/photo-0${n}`,
  altText,
  caption: null,
});

describe("featuredPhoto", () => {
  it("uses the first gallery photo by default", () => {
    expect(
      featuredPhoto({ name: "FDR", heroPhotoPath: null, photos: [photo(0, "Bowl"), photo(1)] }),
    ).toEqual({ storagePath: "parks/fdr/photo-00", alt: "Bowl" });
  });

  it("uses the chosen photo, with its own description", () => {
    expect(
      featuredPhoto({
        name: "FDR",
        heroPhotoPath: "parks/fdr/photo-01",
        photos: [photo(0, "Bowl"), photo(1, "Ledges")],
      }),
    ).toEqual({ storagePath: "parks/fdr/photo-01", alt: "Ledges" });
  });

  it("works when the chosen photo isn't in the gallery", () => {
    expect(
      featuredPhoto({ name: "FDR", heroPhotoPath: "parks/fdr/hero", photos: [photo(0, "Bowl")] }),
    ).toEqual({ storagePath: "parks/fdr/hero", alt: "FDR hero photo" });
  });

  it("is null without photos", () => {
    expect(featuredPhoto({ name: "FDR", heroPhotoPath: null, photos: [] })).toBeNull();
  });
});
