"use client";

import { useEffect, useState } from "react";
import type { FactsResult } from "@/lib/types";

type State = { id: string; data?: FactsResult; error?: string };

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\.|^en\./, "");
  } catch {
    return "source";
  }
}

function SourceLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="ml-1 whitespace-nowrap text-xs text-fuchsia-300 hover:underline"
      title={url}
    >
      source: {hostLabel(url)} ↗
    </a>
  );
}

/** History blurb and cool facts, each with a link to the text it came from. */
export function FactsSection({ songId }: { songId: string }) {
  const [state, setState] = useState<State | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/facts/${encodeURIComponent(songId)}`, { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("Couldn't load history right now.");
        setState({ id: songId, data: (await res.json()) as FactsResult });
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setState({ id: songId, error: e.message });
      });
    return () => ctrl.abort();
  }, [songId, retry]);

  const current = state?.id === songId ? state : null;

  return (
    <section aria-live="polite">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">History &amp; cool facts</h3>
      {!current && (
        <div className="animate-pulse space-y-2" aria-label="Loading history">
          <div className="h-3 rounded bg-slate-800" />
          <div className="h-3 w-5/6 rounded bg-slate-800" />
          <div className="h-3 w-2/3 rounded bg-slate-800" />
        </div>
      )}
      {current?.error && (
        <p className="text-sm text-slate-400">
          {current.error}{" "}
          <button type="button" onClick={() => setRetry((r) => r + 1)} className="text-fuchsia-300 hover:underline">
            Retry
          </button>
        </p>
      )}
      {current?.data && current.data.status === "none" && <p className="text-sm text-slate-500">No history found yet.</p>}
      {current?.data && current.data.status === "ok" && (
        <div className="space-y-3 text-sm leading-relaxed text-slate-200">
          {current.data.history && (
            <p>
              {current.data.history.text}
              <SourceLink url={current.data.history.sourceUrl} />
            </p>
          )}
          {current.data.facts.length > 0 && (
            <ul className="space-y-2">
              {current.data.facts.map((f, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden className="text-fuchsia-300">✦</span>
                  <span>
                    {f.text}
                    <SourceLink url={f.sourceUrl} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-500">
            {current.data.generator === "claude"
              ? "Summarized by Claude using only the linked sources."
              : "Excerpt from the linked source. Add an Anthropic API key for summarized facts."}
          </p>
        </div>
      )}
    </section>
  );
}
