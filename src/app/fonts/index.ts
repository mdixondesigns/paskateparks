import localFont from "next/font/local";

// Self-hosted (latin subset, variable weight, SIL OFL — licenses alongside).
// ~64KB for both families; next/font preloads them and generates size-matched
// fallbacks so text doesn't jump when they swap in.
const display = localFont({
  src: "./baloo-2-latin-wght-normal.woff2",
  weight: "400 800",
  variable: "--font-baloo",
  display: "swap",
});

const body = localFont({
  src: "./nunito-sans-latin-wght-normal.woff2",
  weight: "200 1000",
  variable: "--font-nunito-sans",
  display: "swap",
});

export const fontVariables = `${display.variable} ${body.variable}`;
