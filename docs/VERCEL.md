# Vercel preview deploys

Each milestone is pushed as its own commit to the development branch. Once the
repo is connected to Vercel, **every push gets its own preview URL**, so you can
open any milestone on your phone.

## One-time setup (about 2 minutes, from your phone or laptop)

1. Go to <https://vercel.com/new> and sign in with GitHub.
2. Under **Import Git Repository**, choose `song-family-tree`. If it isn't
   listed, click **Adjust GitHub App Permissions** and give the Vercel app
   access to this repo.
3. Leave the defaults (Framework: **Next.js**, build `next build`). Click **Deploy**.
   No environment variables are needed: the app runs in seed mode without them.
4. (Optional, for live mode) **Settings → Environment Variables**, scope
   **Preview** (and Production if you like):
   - `GENIUS_ACCESS_TOKEN`
   - `ANTHROPIC_API_KEY`
   - `APP_CONTACT` (URL or email for the MusicBrainz User-Agent)
   Then redeploy.

## Viewing previews on your phone

- **Latest build of the branch:** Vercel gives every branch a stable alias:
  `https://song-family-tree-git-<branch-slug>-<your-team>.vercel.app`
  (shown under **Deployments → Branch**). Bookmark it. It always shows the newest push.
- **A specific milestone:** in the Vercel dashboard (or the Vercel mobile site),
  open **Deployments**. Each milestone commit (`Milestone 1: …`, `Milestone 2: …`)
  has its own permanent URL.
- On GitHub mobile, each commit on the branch shows a ✓ check from Vercel. Tap it
  to open that commit's preview.
- The footer of every page shows the milestone number and commit SHA, so you
  always know which build you're looking at.

## Things to know

- **Preview protection:** Vercel turns on "Vercel Authentication" for previews by
  default, so you'll be asked to sign in to Vercel on your phone. To share
  previews without a login, turn it off under **Settings → Deployment Protection**.
- **Pushes made before you connect** don't get previews automatically. After
  connecting, open the commit in **Deployments → Create Deployment** (or push
  again) to build an older milestone.
- **Cache on Vercel:** serverless functions only have a writable `/tmp`, so the
  SQLite cache there is per-instance and temporary. Seed data is always bundled.
  For a durable cache you'd swap `src/lib/db.ts` for a hosted database (e.g.
  Turso/libSQL); the rest of the app doesn't change.
- If `better-sqlite3` ever fails to load on the platform, the app logs a warning
  and falls back to an in-memory cache, so pages still render.
