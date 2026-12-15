export const MILESTONE = { number: 2, label: "Live data + search" };

export function buildInfo() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_COMMIT_SHA ?? "";
  const branch = process.env.VERCEL_GIT_COMMIT_REF ?? "";
  return { sha: sha.slice(0, 7), branch, env: process.env.VERCEL_ENV ?? "local" };
}
