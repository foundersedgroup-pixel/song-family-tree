import type { Core } from "cytoscape";
import type { WebGeometry } from "./webLayout";

const TAU = Math.PI * 2;

function dedupe(angles: number[], min = 0.1): number[] {
  const out: number[] = [];
  for (const a of angles) if (!out.length || a - out[out.length - 1] > min) out.push(a);
  if (out.length > 2 && out[0] + TAU - out[out.length - 1] < min) out.pop();
  return out;
}

/** One ring of web silk: straight-ish threads between spokes that sag slightly toward the center. */
function thread(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spokes: number[]) {
  ctx.beginPath();
  for (let i = 0; i <= spokes.length; i++) {
    const a = spokes[i % spokes.length];
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) {
      ctx.moveTo(px, py);
      continue;
    }
    const prev = spokes[(i - 1) % spokes.length];
    let mid = (prev + (a < prev ? a + TAU : a)) / 2;
    if (mid > TAU) mid -= TAU;
    const sag = r * 0.93;
    ctx.quadraticCurveTo(x + Math.cos(mid) * sag, y + Math.sin(mid) * sag, px, py);
  }
  ctx.stroke();
}

/**
 * Paints the spider-web backdrop behind the graph: spokes, silk rings at each
 * generation's radius, a soft glow, and (when `t` is given) "sound wave"
 * ripples travelling outward from the center song.
 */
export function drawWebBackdrop(
  canvas: HTMLCanvasElement,
  cy: Core,
  geo: WebGeometry | null,
  t: number | null,
  stars = false,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (stars) drawStars(ctx, w, h, cy, t);
  if (!geo || !geo.rings.length) return;

  const zoom = cy.zoom();
  const pan = cy.pan();
  const x = geo.cx * zoom + pan.x;
  const y = geo.cy * zoom + pan.y;
  const outer = (geo.rings[geo.rings.length - 1] + 150) * zoom;
  const spokes = dedupe(geo.spokes);

  // Glow
  const glow = ctx.createRadialGradient(x, y, 0, x, y, outer);
  glow.addColorStop(0, "rgba(30, 215, 96, 0.16)");
  glow.addColorStop(0.45, "rgba(30, 215, 96, 0.05)");
  glow.addColorStop(1, "rgba(30, 215, 96, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Spokes
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.055)";
  ctx.beginPath();
  for (const a of spokes) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
  }
  ctx.stroke();

  // Silk rings: one at each generation, plus finer ones in between.
  const radii: { r: number; strong: boolean }[] = [];
  let prev = 0;
  for (const r of geo.rings) {
    const step = (r - prev) / 3;
    radii.push({ r: prev + step, strong: false }, { r: prev + 2 * step, strong: false }, { r, strong: true });
    prev = r;
  }
  radii.push({ r: prev + 75, strong: false }, { r: prev + 150, strong: false });
  for (const { r, strong } of radii) {
    ctx.strokeStyle = strong ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.04)";
    ctx.lineWidth = strong ? 1.2 : 1;
    thread(ctx, x, y, r * zoom, spokes);
  }

  // Ripples
  if (t !== null) {
    const maxR = geo.rings[geo.rings.length - 1] + 150;
    for (let k = 0; k < 3; k++) {
      const phase = (t / 5200 + k / 3) % 1;
      const alpha = Math.sin(phase * Math.PI) * 0.28;
      ctx.strokeStyle = `rgba(30, 215, 96, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      thread(ctx, x, y, Math.max(4, phase * maxR * zoom), spokes);
    }
  }
}

// Fixed pseudo-random star field (same every frame), drifting slowly with the camera.
const STARS = Array.from({ length: 220 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return { x: r(1), y: r(2), size: 0.4 + r(3) * 1.4, phase: r(4) * TAU, depth: 0.05 + r(5) * 0.2, green: r(6) > 0.85 };
});

function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, cy: Core, t: number | null) {
  const pan = cy.pan();
  const W = Math.max(w, 1);
  const H = Math.max(h, 1);
  for (const s of STARS) {
    const x = (((s.x * W + pan.x * s.depth) % W) + W) % W;
    const y = (((s.y * H + pan.y * s.depth) % H) + H) % H;
    const tw = t === null ? 0.6 : 0.35 + 0.35 * Math.sin(t / 900 + s.phase);
    ctx.fillStyle = s.green ? `rgba(30, 215, 96, ${(tw * 0.9).toFixed(3)})` : `rgba(255, 255, 255, ${(tw * 0.7).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, s.size, 0, TAU);
    ctx.fill();
  }
}
