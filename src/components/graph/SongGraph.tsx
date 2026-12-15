"use client";

import { useEffect, useRef, useState } from "react";
import type { Core, ElementDefinition, EventObject, NodeSingular } from "cytoscape";
import { RELATION_COLORS } from "@/lib/relationStyle";
import { artDataUri, initials, songArt } from "@/lib/art";
import { shortRelationLabel } from "@/lib/graph";
import type { GraphPayload, Rating } from "@/lib/types";
import { graphStyle } from "./graphStyle";
import { applyTimelineLayout } from "./timelineLayout";
import { computeWebLayout, type WebGeometry } from "./webLayout";
import { drawWebBackdrop } from "./webBackdrop";

export type GraphLayout = "web" | "timeline" | "force";

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function hexToRgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; // no spaces: Cytoscape splits stop lists on spaces
}

function curveFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const mag = 14 + (Math.abs(h) % 16);
  return h & 1 ? mag : -mag;
}

function toElements(graph: GraphPayload): ElementDefinition[] {
  const degree = new Map<string, number>();
  for (const e of graph.edges) {
    degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
    degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
  }
  const nodes: ElementDefinition[] = graph.nodes.map((n) => {
    if (n.kind === "more") {
      return {
        data: { id: n.id, label: `+${n.moreCount ?? ""}`, title: n.title, moreFor: n.moreFor, moreDir: n.moreDir, generation: n.generation },
        classes: "more",
      };
    }
    const isCenter = n.id === graph.center;
    const art = songArt(n.id);
    return {
      data: {
        id: n.id,
        year: n.year,
        title: n.title,
        artist: n.artist,
        rating: n.rating,
        score: n.score,
        generation: n.generation,
        label: isCenter ? `${clip(n.title, 30)}\n${clip(n.artist, 30)}` : `${clip(n.title, 24)}\n${clip(n.artist, 22)}`,
        size: isCenter
          ? 96
          : graph.center
            ? 48 + 5 * Math.min(degree.get(n.id) ?? 1, 4)
            : Math.min(96, 30 + 11 * Math.sqrt(degree.get(n.id) ?? 1)), // Universe: size by number of links
        art: artDataUri(n.id, { initials: initials(n.title) }),
        glow: art.base,
      },
      classes: `song rating-${n.rating}${isCenter ? " center" : ""}`,
    };
  });
  const edges: ElementDefinition[] = graph.edges.map((e) => {
    const color = RELATION_COLORS[e.type];
    return {
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        short: e.type === "more" ? "" : e.type === "artist" ? "same artist" : shortRelationLabel({ type: e.type, element: e.element }),
        color,
        curve: curveFor(e.id),
      },
      classes: `rel-${e.type}`,
      // Fades in from the source (older) end and brightens toward the borrower.
      style:
        e.type === "more" || e.type === "artist"
          ? {}
          : { "line-gradient-stop-colors": `${hexToRgba(color, 0.18)} ${color}`, "line-gradient-stop-positions": "0% 100%" },
    } as ElementDefinition;
  });
  return [...nodes, ...edges];
}

type Tip =
  | { kind: "edge"; x: number; y: number; text: string }
  | { kind: "node"; x: number; y: number; below: boolean; title: string; artist: string; year?: number; rating?: Rating; score?: number; glow: string }
  | null;

const RATING_DOT: Record<Rating, string> = { Original: "#22c55e", Partial: "#eab308", Copy: "#ef4444" };

export function SongGraph({
  graph,
  selectedId,
  onSelect,
  onOpenMore,
  layout = "web",
}: {
  graph: GraphPayload;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOpenMore: (songId: string) => void;
  layout?: GraphLayout;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cyRef = useRef<Core | null>(null);
  const geoRef = useRef<WebGeometry | null>(null);
  const selectedRef = useRef<string | null>(selectedId);
  const layoutRef = useRef<GraphLayout>(layout);
  const handlers = useRef({ onSelect, onOpenMore });
  const [tip, setTip] = useState<Tip>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    handlers.current = { onSelect, onOpenMore };
    layoutRef.current = layout;
  });

  // Create the Cytoscape instance once (client only), plus the animation loop.
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let tipTimer: ReturnType<typeof setTimeout> | undefined;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      try {
        const [{ default: cytoscape }, { default: dagre }] = await Promise.all([import("cytoscape"), import("cytoscape-dagre")]);
        if (cancelled || !containerRef.current) return;
        const g = globalThis as unknown as { __sftDagre?: boolean };
        if (!g.__sftDagre) {
          cytoscape.use(dagre);
          g.__sftDagre = true;
        }
        const cy = cytoscape({
          container: containerRef.current,
          style: graphStyle,
          minZoom: 0.12,
          maxZoom: 2.5,
          boxSelectionEnabled: false,
        });
        cyRef.current = cy;
        (window as unknown as { __sftCy?: Core }).__sftCy = cy; // handy for debugging and screenshots

        cy.on("tap", "node.song", (e) => handlers.current.onSelect(e.target.id()));
        cy.on("tap", "node.more", (e) => handlers.current.onOpenMore(e.target.data("moreFor")));
        cy.on("tap", (e) => {
          if (e.target === cy) handlers.current.onSelect(null);
        });

        cy.on("mouseover", "node.song", (e) => {
          const n = e.target as NodeSingular;
          containerRef.current?.style.setProperty("cursor", "pointer");
          focusOn(cy, n.id());
          const p = n.renderedPosition();
          const half = n.renderedOuterHeight() / 2;
          // Not enough room above the song? Show the card underneath instead.
          const below = p.y - half < 120;
          setTip({
            kind: "node",
            x: p.x,
            y: below ? p.y + half + 44 : p.y - half,
            below,
            title: n.data("title"),
            artist: n.data("artist"),
            year: n.data("year"),
            rating: n.data("rating"),
            score: n.data("score"),
            glow: n.data("glow"),
          });
        });
        cy.on("mouseout", "node.song", () => {
          containerRef.current?.style.setProperty("cursor", "default");
          focusOn(cy, selectedRef.current);
          setTip(null);
        });
        cy.on("mouseover", "node.more", () => containerRef.current?.style.setProperty("cursor", "pointer"));
        cy.on("mouseout", "node.more", () => containerRef.current?.style.setProperty("cursor", "default"));

        const showEdge = (e: EventObject) => {
          const edge = e.target;
          edge.addClass("hover");
          const p = edge.renderedMidpoint();
          setTip({ kind: "edge", x: p.x, y: p.y, text: edge.data("label") });
        };
        cy.on("mouseover", "edge", showEdge);
        cy.on("mouseout", "edge", (e) => {
          e.target.removeClass("hover");
          setTip(null);
        });
        // Touch screens have no hover: tapping an edge shows its label for a few seconds.
        cy.on("tap", "edge", (e) => {
          showEdge(e);
          clearTimeout(tipTimer);
          tipTimer = setTimeout(() => {
            e.target.removeClass("hover");
            setTip(null);
          }, 3500);
        });
        cy.on("pan zoom", () => setTip(null));

        // One loop drives the backdrop ripples, the flowing links and the center's pulse.
        let offset = 0;
        const frame = (t: number) => {
          raf = requestAnimationFrame(frame);
          if (document.hidden || !cyRef.current) return;
          if (canvasRef.current) drawWebBackdrop(canvasRef.current, cy, geoRef.current, reduceMotion ? null : t, layoutRef.current === "force");
          if (reduceMotion) return;
          offset -= 0.6;
          const flowing = cy.edges(".flow");
          const center = cy.nodes(".center");
          cy.batch(() => {
            if (flowing.nonempty()) flowing.style("line-dash-offset", offset);
            if (center.nonempty() && !center.first().hasClass("faded") && !center.first().selected()) {
              center.style("underlay-padding", 13 + Math.sin(t / 520) * 6);
              center.style("underlay-opacity", 0.32 + Math.sin(t / 520) * 0.12);
            }
          });
        };
        raf = requestAnimationFrame(frame);
        setReady(true);
      } catch (err) {
        console.error("Graph failed to load", err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(tipTimer);
      cyRef.current?.destroy();
      cyRef.current = null;
    };
  }, []);

  // Sync elements whenever the graph or layout changes, then animate into place.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !ready) return;
    const before = new Map<string, { x: number; y: number }>();
    cy.nodes(".song, .more").forEach((n) => {
      before.set(n.id(), { ...n.position() });
    });

    cy.batch(() => {
      cy.elements().remove();
      cy.add(toElements(graph));
    });

    // Work out the target positions.
    const targets = new Map<string, { x: number; y: number }>();
    if (layout === "web") {
      const { positions, geometry } = computeWebLayout(cy, graph.center);
      for (const [k, v] of positions) targets.set(k, v);
      geoRef.current = geometry;
      // Links between two songs on the same ring are the web's "cross threads".
      cy.edges().forEach((e) => {
        const s = positions.get(e.source().id());
        const t = positions.get(e.target().id());
        if (!s || !t || e.source().id() === graph.center || e.target().id() === graph.center) return;
        if (Math.abs(Math.hypot(s.x, s.y) - Math.hypot(t.x, t.y)) < 40) e.addClass("cross");
      });
    } else if (layout === "force") {
      geoRef.current = null;
      cy.layout({
        name: "cose",
        animate: false,
        randomize: true,
        fit: false,
        nodeDimensionsIncludeLabels: true,
        idealEdgeLength: () => 70,
        nodeRepulsion: () => 90000,
        edgeElasticity: () => 120,
        gravity: 0.6,
        componentSpacing: 70,
        nodeOverlap: 24,
        numIter: 1800,
      } as never).run();
      cy.nodes().forEach((n) => {
        targets.set(n.id(), { ...n.position() });
      });
    } else {
      geoRef.current = null;
      applyTimelineLayout(cy, graph.center);
      cy.nodes().forEach((n) => {
        targets.set(n.id(), { ...n.position() });
      });
    }

    // Start positions: songs already on screen stay put; new ones burst out of a neighbour (or the center).
    const origin = targets.get(graph.center) ?? { x: 0, y: 0 };
    cy.nodes(".song, .more").forEach((n) => {
      const prev = before.get(n.id());
      if (prev) n.position(prev);
      else {
        const nb = n.neighborhood("node").filter((m) => before.has(m.id())).first();
        n.position(nb.nonempty() ? { ...before.get(nb.id())! } : { ...origin });
      }
    });
    const fresh = cy.nodes(".song, .more").filter((n) => !before.has(n.id()));
    fresh.addClass("entering");
    cy.edges().addClass("entering");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const l = cy.layout({
      name: "preset",
      positions: ((n: NodeSingular) => targets.get(n.id()) ?? n.position()) as never,
      animate: !reduceMotion,
      animationDuration: 850,
      animationEasing: "ease-out-cubic",
      fit: true,
      padding: 48,
    });
    l.one("layoutstop", () => {
      if (layout === "force" && cy.zoom() < 0.6) {
        const hub = cy.nodes(".song").max((n) => n.degree(false)).ele;
        cy.animate({ center: { eles: hub }, zoom: 0.6 }, { duration: 450, easing: "ease-in-out-cubic" });
      } else if (cy.zoom() > 1.2) {
        cy.animate({ zoom: { level: 1.2, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } }, { duration: 200 });
      }
    });
    l.run();
    let edgeTimer: ReturnType<typeof setTimeout> | undefined;
    const raf = requestAnimationFrame(() => {
      fresh.removeClass("entering");
      edgeTimer = setTimeout(() => cy.edges().removeClass("entering"), reduceMotion ? 0 : 420);
    });
    focusOn(cy, selectedRef.current);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(edgeTimer);
    };
  }, [graph, ready, layout]);

  useEffect(() => {
    selectedRef.current = selectedId;
    const cy = cyRef.current;
    if (!cy || !ready) return;
    cy.$(":selected").unselect();
    if (selectedId) cy.$id(selectedId).select();
    focusOn(cy, selectedId);
    // In the big Universe map, fly to whatever was picked (e.g. from search).
    if (selectedId && layout === "force") {
      const n = cy.$id(selectedId);
      if (n.nonempty()) cy.animate({ center: { eles: n }, zoom: Math.max(cy.zoom(), 1.1) }, { duration: 500, easing: "ease-in-out-cubic" });
    }
  }, [selectedId, ready, graph, layout]);

  return (
    <div className="graph-stage relative h-full w-full overflow-hidden">
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
      <div ref={containerRef} className="graph-canvas h-full w-full" aria-label="Song family web" role="img" />
      {!ready && !failed && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-3 text-sm text-zinc-400">
            <span className="eq" aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </span>
            Spinning the web…
          </div>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-zinc-300">
          The graph couldn&apos;t load in this browser. Switch to List view to explore the tree.
        </div>
      )}
      {tip?.kind === "edge" && (
        <div
          className="pointer-events-none absolute z-10 max-w-64 -translate-x-1/2 -translate-y-full rounded-lg bg-zinc-900/95 px-3 py-2 text-xs text-zinc-100 shadow-2xl ring-1 ring-white/10 backdrop-blur"
          style={{ left: tip.x, top: tip.y - 10 }}
        >
          {tip.text}
        </div>
      )}
      {tip?.kind === "node" && (
        <div
          className={`pointer-events-none absolute z-10 w-64 -translate-x-1/2 overflow-hidden ${tip.below ? "fade-up" : "tip-pop -translate-y-full"} rounded-xl bg-zinc-900/95 text-xs shadow-2xl ring-1 ring-white/10 backdrop-blur`}
          style={{ left: tip.x, top: tip.below ? tip.y : tip.y - 12 }}
        >
          <div className="h-1" style={{ background: tip.glow }} />
          <div className="px-3 py-2">
            <div className="truncate text-sm font-bold text-white">{tip.title}</div>
            <div className="truncate text-zinc-400">
              {tip.artist}
              {tip.year ? ` · ${tip.year}` : ""}
            </div>
            {tip.rating && (
              <div className="mt-1.5 flex items-center gap-1.5 text-zinc-300">
                <span className="h-2 w-2 rounded-full" style={{ background: RATING_DOT[tip.rating] }} />
                {tip.rating}
                {tip.score !== undefined && <span className="whitespace-nowrap text-zinc-500">· {tip.score}/100</span>}
                <span className="ml-auto whitespace-nowrap text-[11px] text-zinc-500">Click for details</span>
              </div>
            )}
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[11px] text-zinc-400 backdrop-blur">
        Pinch or scroll to zoom · drag to pan
      </div>
    </div>
  );
}

/** Highlight one song's neighbourhood: everything else fades back and its links start flowing. */
function focusOn(cy: Core, id: string | null) {
  cy.batch(() => {
    cy.elements().removeClass("faded focus flow show-label");
    if (!id) return;
    const node = cy.$id(id);
    if (node.empty()) return;
    const hood = node.closedNeighborhood();
    cy.elements().not(hood).not(".year-label").addClass("faded");
    hood.nodes().addClass("focus");
    node.connectedEdges().addClass("flow show-label");
  });
}
