export type Song = {
  id: string;
  title: string;
  artist: string;
  year?: number;
  geniusId?: number;
  geniusUrl?: string;
  mbid?: string;
  wikipediaUrl?: string;
};

export type RelationType = "sample" | "interpolation" | "cover" | "remix" | "replay";

export type RelationSource = "genius" | "musicbrainz" | "seed";

export type Relation = {
  /** The newer song (the borrower). */
  from: string;
  /** The older song (the source). */
  to: string;
  type: RelationType;
  /** What was borrowed, e.g. "drum break", "chorus melody", "bassline", if known. */
  element?: string;
  source: RelationSource;
};

export type Rating = "Original" | "Partial" | "Copy";

export type Deduction = {
  relationTo?: string;
  type: RelationType;
  element?: string;
  points: number;
  doubled: boolean;
};

export type RatingResult = {
  rating: Rating;
  score: number;
  deductions: Deduction[];
};

export type Lineage = {
  id: string;
  name: string;
  /** Song id to open when this lineage is picked. */
  root: string;
};

export type SeedData = {
  songs: Song[];
  relations: Relation[];
  lineages: Lineage[];
};

export type GraphNode = {
  id: string;
  kind: "song" | "more";
  title: string;
  artist: string;
  year?: number;
  rating?: Rating;
  score?: number;
  /** Negative = ancestor generations, positive = descendant generations, 0 = center. */
  generation: number;
  /** For "+N more" nodes: the song whose overflow this represents. */
  moreFor?: string;
  moreCount?: number;
  moreDir?: "up" | "down";
};

export type GraphEdge = {
  id: string;
  /** Older song (the source). */
  source: string;
  /** Newer song (the borrower). */
  target: string;
  /** "artist" = a faint same-artist thread (not a borrowing); "more" = overflow link. */
  type: RelationType | "more" | "artist";
  element?: string;
  /** Human sentence, e.g. "Ice Ice Baby samples the bassline of Under Pressure". */
  label: string;
};

export type GraphPayload = {
  center: string;
  depth: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
  truncated: boolean;
  mode: AppMode;
  /** "lineage" = straight up/down only; "web" = siblings and cousins too. */
  scope?: "lineage" | "web";
};

export type AppMode = "seed" | "live";

export type Fact = { text: string; sourceUrl: string };

export type FactsResult = {
  songId: string;
  status: "ok" | "none";
  history: { text: string; sourceUrl: string } | null;
  facts: Fact[];
  /** "claude" when Claude wrote the blurb from sources; "extract" when we show the source text itself. */
  generator: "claude" | "extract" | "none";
  sources: { label: string; url: string }[];
  generatedAt: number;
};
