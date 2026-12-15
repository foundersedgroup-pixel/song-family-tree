# 🌳 Song Family Tree

Search for a song and explore its musical lineage as an interactive web:

- **Sources:** what it samples, interpolates, replays, covers or remixes (and what those borrowed).
- **Borrowers:** the later songs that borrowed from it.
- **Siblings and cousins:** other songs that borrowed the same sources, so overlapping families
  show up in one view.
- **The Universe:** every song and every known borrowing in one force-directed mind map.

Every song gets an **originality rating** (🟢 Original, 🟡 Partial or 🔴 Copy) and a 0–100 score.
Leaderboards rank the most original, most inspired and most influential songs, and **Fun path**
finds the shortest borrowing chain between any two songs.

| Desktop | Phone |
|---|---|
| ![Song tree with side panel](docs/screenshots/song-tree.png) | ![Tree on a phone](docs/screenshots/mobile-tree.png) |
| ![Home page with leaderboards](docs/screenshots/home.png) | ![Bottom sheet on a phone](docs/screenshots/mobile-sheet.png) |
| ![Rankings](docs/screenshots/rankings.png) | ![Fun path on a phone](docs/screenshots/mobile-fun-path.png) |
| ![The Universe mind map](docs/screenshots/universe.png) | |

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

With no keys, the app runs in **seed mode**: 85 songs and 33 famous lineages from
[`data/seed.json`](data/seed.json). Nothing else is needed.

### Live mode (optional keys)

```bash
cp .env.example .env.local
```

| Variable | What it unlocks |
|---|---|
| `GENIUS_ACCESS_TOKEN` | Search any song; sample/cover/remix/interpolation relationships from Genius. Free at <https://genius.com/api-clients> ("Generate access token"). |
| `ANTHROPIC_API_KEY` | History blurbs and cool facts written by Claude from the fetched source text. Without it, the panel shows the Wikipedia/Genius text itself. |
| `APP_CONTACT` | A URL or email to put in the User-Agent sent to MusicBrainz and Wikipedia (their API etiquette asks for one). |
| `OFFLINE_MODE=1` | Never touch the network (pure demo). |
| `SFT_DB_PATH` | Where the SQLite cache lives (default `./.cache/song-family-tree.db`; `/tmp/…` on Vercel). |

Wikipedia and MusicBrainz need no key. They're used whenever the network is reachable and
`OFFLINE_MODE` isn't set.

### Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build && npm start` | Production build |
| `npm test` | Unit tests (rating logic, graph, rankings, path, live clients, facts) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run seed` | Rebuild `data/seed.json` from `scripts/build-seed.mjs` (runs integrity checks) |

## How it works

```
src/
  app/                     pages + API routes (Next.js App Router)
    page.tsx               home: search, random lineage, leaderboard preview
    song/[id]/page.tsx     interactive family web
    universe/page.tsx      every song in one mind map
    rankings/, path/       leaderboards, Fun path
    api/                   search, graph, song, facts, rankings, path, random, health
  lib/
    config/originality.ts  ← tune the rating weights here
    rating.ts              originality rating + score
    store.ts               in-memory graph of seed + cached songs (merges duplicates)
    db.ts                  SQLite cache (better-sqlite3), in-memory fallback
    graph.ts               builds the web around a song (lineage/web scope, depth, 60-node cap, "+N more")
    universe.ts            the whole known graph, for the Universe page
    artistLinks.ts         faint same-artist threads (never counted as borrowings)
    art.ts                 generated cover art per song (no real artwork is used)
    rankings.ts, path.ts   leaderboards, shortest chain
    live.ts                orchestrates live lookups (budgeted, never throws)
    facts.ts               source-grounded history & facts
    clients/               genius, musicbrainz, wikipedia, claude, cached http
  components/              SongExplorer, graph/ (Cytoscape), SidePanel, FactsSection, …
data/seed.json             bundled demo dataset
```

### Data sources

1. **Genius API**: `song_relationships` (`samples`, `sampled_in`, `interpolates`, `cover_of`, `remix_of`, …) is the main relationship source.
2. **MusicBrainz**: fills in release years and recording-level "samples material"/remix links. Throttled to under 1 request/second, with a User-Agent.
3. **Wikipedia REST** (`/page/summary`): background text for each song and artist.
4. **Claude** (`claude-sonnet-5-5`): turns that text into a short history and up to 3 facts.

Every HTTP response is cached in SQLite, so a song is fetched once. Live songs that match a
seed song (same title and artist) are merged into it, so the two sources combine into one tree.
Nothing is scraped, and no audio is stored or streamed. "Listen" buttons open Spotify and
YouTube search pages.

### Originality rating

Computed from a song's **upstream** relations only:

| Rating | Rule |
|---|---|
| 🟢 Original | No known upstream relations |
| 🟡 Partial | Samples, interpolations or replays |
| 🔴 Copy | A cover or remix of another song's composition |

The score starts at 100 and subtracts per relation: cover/remix −60, interpolation −20,
sample −15, replay −15, floored at 0. If the borrowed element is a hook or chorus, that
deduction doubles. All weights and keywords live in
[`src/lib/config/originality.ts`](src/lib/config/originality.ts).

*Ratings reflect known borrowings in public databases, not legal judgments. Unknown samples may exist.*

### Facts and accuracy

- History and facts are only ever generated from fetched source text (the Genius description
  and Wikipedia summaries). Claude is told: *"Use only the provided text. If it has no
  interesting facts, return none."*
- Each item cites the numbered source it came from; we keep its URL and show a "source" link.
  Items that cite an unknown source are dropped.
- No source text means the panel shows **"No history found yet"**. Nothing is invented.
- Results are cached in SQLite. A lookup that failed because a site was unreachable isn't
  cached as empty, so it's retried.

### The web

- **Web view (default):** a radial "spider web" layout. The song sits in the middle and each
  relative sits on a ring for its distance; each branch gets a slice of the circle sized by how
  much hangs off it. Sources fan out above, borrowers below. A canvas behind the graph draws the
  web's silk and a "sound wave" ripple that pulses out from the center.
- **Whole web / Direct line:** "Whole web" follows relations in every direction, so siblings and
  cousins appear; "Direct line" goes straight up and straight down only. Any relation between two
  songs on screen is drawn, even if the walk didn't travel it. Songs that share an artist are
  joined by a faint dotted thread (credits, not borrowings: never counted in ratings).
- **Timeline view:** Cytoscape with `cytoscape-dagre`, then one row per release year (oldest on
  top). Year labels run down the left.
- Links are coloured by relation type and fade from the source to the borrower. Hovering a song
  lights up its neighbourhood (everything else dims) and its links start flowing; hover or tap a
  link to see what was borrowed. Every song has a generated gradient cover (no real artwork).
  Animations respect "reduce motion".
- Click a song for the side panel (a bottom sheet on phones): rating breakdown, history and facts,
  borrowed-from and borrowed-by lists, listen links, and **Expand this branch**.
- 1–3 generations each way. The graph is capped at 60 songs; overflow becomes a "+N more" node
  that opens that part of the tree.
- A **List** view shows the same tree as text (also handy for screen readers).

## Deploying (Vercel previews)

See **[docs/VERCEL.md](docs/VERCEL.md)**. Short version: import the repo at
<https://vercel.com/new>, keep the defaults, and every push gets its own preview URL. The footer
shows the milestone and commit, so you know which build you're looking at.

On Vercel the SQLite cache lives in `/tmp` and is per-instance and short-lived. Seed data is always
bundled. For a durable cache, swap `src/lib/db.ts` for a hosted database; nothing else changes.

## About the seed data

`data/seed.json` is generated from [`scripts/build-seed.mjs`](scripts/build-seed.mjs). Every
relation and year was checked against Wikipedia and MusicBrainz (December 2026):

- **Relations:** each one is named in the Wikipedia article for the borrower, the source, or the
  album it appeared on (for example, the *Amen break* article for the Amen lineage). Two relations
  that neither Wikipedia nor MusicBrainz's sample credits confirmed were removed: Oasis's
  "D'You Know What I Mean?" and Shy FX & UK Apache's "Original Nuttah" sampling the Amen break.
  They were replaced by two uses the Amen break article does name: Salt-N-Pepa's "I Desire" and
  Rob Base & DJ E-Z Rock's "Keep It Going Now".
- **Years:** compared with the earliest MusicBrainz release; the six that disagreed were checked
  against Wikipedia, which confirmed the seed year each time (MusicBrainz's search had matched a
  later reissue).

Each relation is marked `"source": "seed"`, and live Genius/MusicBrainz data is merged on top when
keys are set. If you spot an error, fix it in the script and run `npm run seed`. The script refuses
to write a relation where the borrower is older than its source.

## Known limits

- Relationship coverage depends on what Genius and MusicBrainz list. Obscure samples may be missing.
- Fun path and leaderboards only use songs that are already in the seed data or have been looked up.
- In live mode a tree request fetches at most ~12 songs' relationships at once, to stay polite
  to the APIs. Expanding branches fetches more.
