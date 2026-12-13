import type { Metadata } from "next";

import { Header } from "~/components/navbar";
import Results from "~/components/results";
import { getLeaderboard } from "~/server/results";

export default async function ResultsPage() {
  const waifus = await getLeaderboard();

  return (
    <div className="flex min-h-screen flex-col items-center justify-between gap-8 py-16">
      <Header />
      <div className="min-h-144">
        <Results waifus={waifus} />
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Waifu Wars - Results",
  description: "Voting results for the best waifu!",
};
