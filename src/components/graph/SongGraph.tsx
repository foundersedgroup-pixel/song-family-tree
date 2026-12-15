"use client";

import { useEffect, useRef, useState } from "react";
import type { Core, ElementDefinition, EventObject } from "cytoscape";
import { RELATION_COLORS } from "@/lib/relationStyle";
import type { GraphPayload } from "@/lib/types";
import { graphStyle } from "./graphStyle";
import { applyTimelineLayout } from "./timelineLayout";

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function toElements(graph: GraphPayload): ElementDefinition[] {
  const nodes: ElementDefinition[] = graph.nodes.map((n) =>
    n.kind === "more"
      ? { data: { id: n.id, label: n.title, moreFor: n.moreFor, moreDir: n.moreDir }, classes: "more" }
      : {
          data: {
            id: n.id,
            year: n.year,
            // The year is on the timeline axis, so the box only needs title + artist.
            label: `${clip(n.title, 26)}\n${clip(n.artist, 26)}`,
          },
          classes: `song rating-${n.rating}${n.id === graph.center ? " center" : ""}`,
        },
  );
  const edges: ElementDefinition[] = graph.edges.map((e) => ({
    data: { id: e.id, source: e.source, target: e.target, label: e.label, color: RELATION_COLORS[e.type] },
    classes: `rel-${e.type}`,
  }));
  return [...nodes, ...edges];
}

type Tooltip = { x: number; y: number; text: string } | null;

export function SongGraph({
  graph,
  selectedId,
  onSelect,
  onOpenMore,
}: {
  graph: GraphPayload;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOpenMore: (songId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const handlers = useRef({ onSelect, onOpenMore });
  const [tooltip, setTooltip] = useState<Tooltip>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    handlers.current = { onSelect, onOpenMore };
  });

  // Create the Cytoscape instance once (client only).
  useEffect(() => {
    let cancelled = false;
    let tooltipTimer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        const [{ default: cytoscape }, { default: dagre }] = await Promise.all([
          import("cytoscape"),
          import("cytoscape-dagre"),
        ]);
        if (cancelled || !containerRef.current) return;
        const g = globalThis as unknown as { __sftDagre?: boolean };
        if (!g.__sftDagre) {
          cytoscape.use(dagre);
          g.__sftDagre = true;
        }
        const cy = cytoscape({
          container: containerRef.current,
          style: graphStyle,
          minZoom: 0.15,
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
        const showEdge = (e: EventObject) => {
          const edge = e.target;
          edge.addClass("hover");
          const p = edge.renderedMidpoint();
          setTooltip({ x: p.x, y: p.y, text: edge.data("label") });
        };
        cy.on("mouseover", "edge", showEdge);
        cy.on("mouseout", "edge", (e) => {
          e.target.removeClass("hover");
          setTooltip(null);
        });
        // Touch screens have no hover: tapping an edge shows its label for a few seconds.
        cy.on("tap", "edge", (e) => {
          showEdge(e);
          clearTimeout(tooltipTimer);
          tooltipTimer = setTimeout(() => {
            e.target.removeClass("hover");
            setTooltip(null);
          }, 3500);
        });
        cy.on("mouseover", "node.song, node.more", () => containerRef.current?.style.setProperty("cursor", "pointer"));
        cy.on("mouseout", "node", () => containerRef.current?.style.setProperty("cursor", "default"));
        cy.on("pan zoom", () => setTooltip(null));
        setReady(true);
      } catch (err) {
        console.error("Graph failed to load", err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(tooltipTimer);
      cyRef.current?.destroy();
      cyRef.current = null;
    };
  }, []);

  // Sync elements whenever the graph changes, then re-run the layout.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !ready) return;
    cy.batch(() => {
      cy.elements().remove();
      cy.add(toElements(graph));
    });
    applyTimelineLayout(cy, graph.center);
    cy.fit(undefined, 36);
    // Don't blow tiny trees up to giant boxes.
    if (cy.zoom() > 1.15) {
      cy.zoom(1.15);
      cy.center();
    }
  }, [graph, ready]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !ready) return;
    cy.$(":selected").unselect();
    if (selectedId) cy.$id(selectedId).select();
  }, [selectedId, ready, graph]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="graph-canvas h-full w-full" aria-label="Song family tree graph" role="img" />
      {!ready && !failed && (
        <div className="absolute inset-0 grid place-items-center text-sm text-slate-400">Drawing the tree…</div>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-300">
          The graph couldn&apos;t load in this browser. Switch to List view to explore the tree.
        </div>
      )}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-10 max-w-64 -translate-x-1/2 -translate-y-full rounded-md bg-slate-950/95 px-2.5 py-1.5 text-xs text-slate-100 shadow-lg ring-1 ring-slate-700"
          style={{ left: tooltip.x, top: tooltip.y - 8 }}
        >
          {tooltip.text}
        </div>
      )}
      <div className="pointer-events-none absolute bottom-2 right-2 rounded bg-slate-900/80 px-2 py-1 text-[11px] text-slate-400">
        Pinch or scroll to zoom · drag to pan
      </div>
    </div>
  );
}
