"use client";

import { useEffect, useRef, useState } from "react";
import { voteEvent } from "~/lib/gtag";
import { voteForPair } from "~/server/actions";
import type { WaifuPair } from "~/validators/pair";
import { pairSchema } from "~/validators/pair";
import { Button } from "./ui/button";
import { WaifuListing } from "./waifu";

async function loadNextPair(pair: WaifuPair) {
  const params = new URLSearchParams([
    ["previous", String(pair.waifu1.id)],
    ["previous", String(pair.waifu2.id)],
  ]);
  const response = await fetch(`/api/pair/?${params}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load the next matchup");
  return pairSchema.parse(await response.json());
}

export function Matchup({ initialPair }: { initialPair: WaifuPair }) {
  const [pair, setPair] = useState(initialPair);
  const [loading, setLoading] = useState(false);
  const [voteSaved, setVoteSaved] = useState(false);
  const [error, setError] = useState<string>();
  const busy = useRef(false);
  const prefetched = useRef<{
    voteId: string;
    result: Promise<WaifuPair | null>;
  } | null>(null);

  useEffect(() => {
    if (prefetched.current?.voteId === pair.voteId) return;
    prefetched.current = {
      voteId: pair.voteId,
      result: loadNextPair(pair).catch(() => null),
    };
  }, [pair]);

  async function advance(choice?: "waifu1" | "waifu2") {
    if (busy.current || (choice && voteSaved)) return;

    busy.current = true;
    setLoading(true);
    setError(undefined);
    let saved = voteSaved;

    try {
      if (choice) {
        const selected = pair[choice].id;
        const against = pair[choice === "waifu1" ? "waifu2" : "waifu1"].id;
        const result = await voteForPair({
          id: pair.voteId,
          selected,
          against,
        });
        if (!result.success) {
          setError(result.message);
          return;
        }
        saved = true;
        setVoteSaved(true);
        voteEvent(selected, against);
      }

      const upcoming =
        prefetched.current?.voteId === pair.voteId
          ? await prefetched.current.result
          : null;
      setPair(upcoming ?? (await loadNextPair(pair)));
      setVoteSaved(false);
    } catch {
      setError(
        saved
          ? "Vote saved. Try loading the next matchup again."
          : choice
            ? "Could not confirm your vote. Try voting again."
            : "Could not load the next matchup. Try again.",
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-4" aria-busy={loading}>
      <div className="animate-fade-in mx-auto flex flex-col items-center justify-center p-8 md:flex-row md:gap-4 lg:gap-16">
        <WaifuListing
          key={`left-${pair.waifu1.id}`}
          waifu={pair.waifu1}
          disabled={loading || voteSaved}
          onVote={() => void advance("waifu1")}
        />
        <p className="p-8 text-xl italic">or</p>
        <WaifuListing
          key={`right-${pair.waifu2.id}`}
          waifu={pair.waifu2}
          disabled={loading || voteSaved}
          onVote={() => void advance("waifu2")}
        />
      </div>

      <Button
        onClick={() => void advance()}
        disabled={loading}
        type="button"
        variant="matchup"
        size="lg"
        className="px-4"
      >
        {voteSaved ? "Next matchup" : "Skip"}
      </Button>

      {error && (
        <p role="alert" className="text-center text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
