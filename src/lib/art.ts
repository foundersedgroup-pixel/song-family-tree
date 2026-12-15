/**
 * Deterministic generated "cover art" for a song: a gradient tile with a
 * simple pattern, derived from the song id. No real artwork is fetched or
 * hosted; it just gives every song a recognisable color identity.
 */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type Art = {
  hue: number;
  hue2: number;
  angle: number;
  pattern: 0 | 1 | 2 | 3;
  /** Solid color for glows and page backdrops. */
  base: string;
  /** Two gradient stops. */
  from: string;
  to: string;
};

export function songArt(id: string): Art {
  const h = hash(id);
  const hue = h % 360;
  const hue2 = (hue + 35 + ((h >>> 9) % 110)) % 360;
  const angle = (h >>> 3) % 360;
  const pattern = ((h >>> 17) % 4) as Art["pattern"];
  const sat = 68 + ((h >>> 21) % 18);
  return {
    hue,
    hue2,
    angle,
    pattern,
    base: `hsl(${hue} ${Math.round(sat * 0.75)}% 34%)`,
    from: `hsl(${hue} ${sat}% 56%)`,
    to: `hsl(${hue2} ${sat}% 30%)`,
  };
}

/** Square SVG markup (viewBox 0 0 100 100). */
export function artSvg(id: string, opts: { initials?: string } = {}): string {
  const a = songArt(id);
  const rad = (a.angle * Math.PI) / 180;
  const x1 = 50 - Math.cos(rad) * 50;
  const y1 = 50 - Math.sin(rad) * 50;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 + Math.sin(rad) * 50;
  const gid = `g${hash(id).toString(36)}`;
  let pattern = "";
  switch (a.pattern) {
    case 0: // vinyl grooves
      pattern = [14, 22, 30, 38, 46]
        .map((r) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="white" stroke-opacity="0.13" stroke-width="1.4"/>`)
        .join("") + `<circle cx="50" cy="50" r="7" fill="black" fill-opacity="0.35"/>`;
      break;
    case 1: // sun disc
      pattern = `<circle cx="${30 + (a.hue % 40)}" cy="${30 + (a.hue2 % 40)}" r="30" fill="white" fill-opacity="0.16"/><circle cx="${30 + (a.hue % 40)}" cy="${30 + (a.hue2 % 40)}" r="18" fill="white" fill-opacity="0.14"/>`;
      break;
    case 2: // stripes
      pattern = Array.from({ length: 7 }, (_, i) => `<rect x="${i * 16 - 10}" y="-20" width="6" height="140" fill="white" fill-opacity="0.09" transform="rotate(${a.angle % 60} 50 50)"/>`).join("");
      break;
    case 3: // waves
      pattern = [30, 50, 70]
        .map((y) => `<path d="M-5 ${y} Q 25 ${y - 14} 50 ${y} T 105 ${y}" fill="none" stroke="white" stroke-opacity="0.16" stroke-width="3"/>`)
        .join("");
      break;
  }
  const text = opts.initials
    ? `<text x="50" y="58" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="26" fill="white" fill-opacity="0.92">${escapeXml(opts.initials)}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"><defs><linearGradient id="${gid}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${a.from}"/><stop offset="1" stop-color="${a.to}"/></linearGradient></defs><rect width="100" height="100" fill="url(#${gid})"/>${pattern}${text}</svg>`;
}

export function artDataUri(id: string, opts: { initials?: string } = {}): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artSvg(id, opts))}`;
}

export function initials(title: string): string {
  const words = title
    .replace(/\([^)]*\)/g, "")
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !/^(the|a|an|of|on|to|and|in)$/i.test(w));
  const first = (w: string) => w.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "";
  return (words.length ? words : [title])
    .map(first)
    .filter(Boolean)
    .slice(0, 2)
    .join("");
}

function escapeXml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}
