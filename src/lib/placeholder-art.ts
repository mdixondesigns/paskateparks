// Stand-in art for parks without a photo. Each park gets one brand color and
// one texture, derived from its name, so the list looks varied but a given park
// looks the same everywhere it appears. The drawings live in globals.css (.art).

// No yellow: that is reserved for the main button on the page.
// Full class names, not template strings, so Tailwind can find them.
const COLORS = ["bg-cyan", "bg-pink", "bg-green", "bg-gold"] as const;
const TEXTURES = ["art-dots", "art-hatch", "art-arcs", "art-checker"] as const;

export function placeholderArt(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const color = COLORS[hash % COLORS.length];
  const texture = TEXTURES[(hash >>> 8) % TEXTURES.length];
  return `art ${color} ${texture}`;
}
