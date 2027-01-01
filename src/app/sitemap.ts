import type { MetadataRoute } from "next";

import { slugForCounty } from "@/lib/counties";
import { obstacleSlug } from "@/lib/labels";
import {
  getCountiesWithOpenParks,
  getObstaclesWithOpenParks,
  getParksForSitemap,
} from "@/lib/park-query";
import { SITE_URL } from "@/lib/site";

// Rebuilt at most once a day, so new parks appear without a deploy.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [parks, counties, obstacles] = await Promise.all([
    getParksForSitemap(),
    getCountiesWithOpenParks(),
    getObstaclesWithOpenParks(),
  ]);

  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/about` },
    { url: `${SITE_URL}/privacy` },
    ...parks.map((p) => ({ url: `${SITE_URL}/park/${p.slug}`, lastModified: p.updatedAt })),
    ...counties.flatMap((name) => {
      const slug = slugForCounty(name);
      return slug ? [{ url: `${SITE_URL}/county/${slug}` }] : [];
    }),
    ...obstacles.map((o) => ({ url: `${SITE_URL}/obstacle/${obstacleSlug(o)}` })),
  ];
}
