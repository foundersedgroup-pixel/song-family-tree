import type { StylesheetJson } from "cytoscape";
import { RATING_COLORS, RELATION_COLORS } from "@/lib/relationStyle";

export const graphStyle: StylesheetJson = [
  {
    selector: "node.song",
    style: {
      shape: "round-rectangle",
      width: 168,
      height: 52,
      "background-color": "#0f172a",
      "border-width": 2,
      "border-color": "#475569",
      label: "data(label)",
      color: "#e2e8f0",
      "font-size": 11,
      "text-wrap": "wrap",
      "text-max-width": "156px",
      "text-valign": "center",
      "text-halign": "center",
      "line-height": 1.25,
    },
  },
  ...(Object.entries(RATING_COLORS).map(([rating, color]) => ({
    selector: `node.rating-${rating}`,
    style: { "border-color": color },
  })) as StylesheetJson),
  {
    selector: "node.center",
    style: {
      width: 184,
      height: 60,
      "border-width": 4,
      "background-color": "#3b0764",
      "font-size": 12,
      "font-weight": "bold",
    },
  },
  {
    selector: "node.song:selected",
    style: { "overlay-color": "#e879f9", "overlay-opacity": 0.18, "overlay-padding": 6 },
  },
  {
    selector: "node.more",
    style: {
      shape: "round-rectangle",
      width: 120,
      height: 36,
      "background-opacity": 0,
      "border-width": 2,
      "border-style": "dashed",
      "border-color": "#64748b",
      label: "data(label)",
      color: "#cbd5e1",
      "font-size": 11,
      "text-valign": "center",
      "text-halign": "center",
    },
  },
  {
    selector: "node.year-label",
    style: {
      width: 1,
      height: 1,
      "background-opacity": 0,
      label: "data(label)",
      color: "#64748b",
      "font-size": 13,
      "font-weight": "bold",
      "text-valign": "center",
      "text-halign": "center",
      events: "no",
    },
  },
  {
    selector: "edge",
    style: {
      width: 2.5,
      "curve-style": "bezier",
      "line-color": "data(color)",
      "target-arrow-shape": "triangle",
      "target-arrow-color": "data(color)",
      "arrow-scale": 0.9,
      opacity: 0.85,
    },
  },
  { selector: "edge.rel-more", style: { "line-style": "dashed", "line-color": RELATION_COLORS.more } },
  { selector: "edge.hover", style: { width: 5, opacity: 1 } },
];
