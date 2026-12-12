import { GoogleAnalytics } from "@next/third-parties/google";

// GA4 for the "PA Skateparks" property (same property the old WordPress site
// reported to via MonsterInsights, so history stays in one place).
// Override with NEXT_PUBLIC_GA_MEASUREMENT_ID if the stream ever changes.
const DEFAULT_MEASUREMENT_ID = "G-M77Q0PE27J";

// Only production sends data. Preview/staging deploys and local dev stay out
// of the reports. VERCEL_ENV is set by Vercel on every deploy.
export function Analytics() {
  if (process.env.VERCEL_ENV !== "production") return null;
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || DEFAULT_MEASUREMENT_ID;
  return <GoogleAnalytics gaId={id} />;
}
