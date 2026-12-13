"use client";

import { useState, useSyncExternalStore } from "react";
import { sortByPerc, sortByVotes } from "~/data/sort";
import { getLocalStorage, setLocalStorage } from "~/lib/storage";
import type { LeaderboardCharacter } from "~/server/results";
import { ResultListing } from "./listing";

type Sort = "perc" | "votes";

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readSort(): Sort {
  try {
    return getLocalStorage<string>("sort", "") === "perc" ? "perc" : "votes";
  } catch {
    return "votes";
  }
}

export default function Results({
  waifus,
}: {
  waifus: LeaderboardCharacter[];
}) {
  const savedSort = useSyncExternalStore<Sort>(
    subscribeToStorage,
    readSort,
    () => "votes",
  );
  const [sortOverride, setSort] = useState<Sort>();
  const sort = sortOverride ?? savedSort;

  function changeSort(value: Sort) {
    setSort(value);
    try {
      setLocalStorage("sort", value);
    } catch {
      // Sorting also works without persistent storage.
    }
  }

  const sorted = sort === "perc" ? sortByPerc(waifus) : sortByVotes(waifus);

  return (
    <>
      <div className="flex flex-col items-center justify-center gap-2 pb-8">
        <h1 className="text-center text-4xl">Results</h1>
        <div className="text-center text-lg">
          Sorted by{" "}
          <button
            type="button"
            aria-pressed={sort === "perc"}
            onClick={() => changeSort("perc")}
            className="text-blue-500 hover:underline aria-pressed:underline"
          >
            win rate
          </button>
          {" or "}
          <button
            type="button"
            aria-pressed={sort === "votes"}
            onClick={() => changeSort("votes")}
            className="text-blue-500 hover:underline aria-pressed:underline"
          >
            votes
          </button>
        </div>
      </div>

      <div className="flex w-full items-center justify-center px-4">
        <ul className="flex w-full max-w-2xl flex-col border">
          {sorted.map((waifu, index) => (
            <ResultListing key={waifu.id} waifu={waifu} rank={index + 1} />
          ))}
        </ul>
      </div>
    </>
  );
}
