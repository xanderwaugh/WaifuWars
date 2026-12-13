import { count, eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { db } from "~/db/client";
import { votes, waifus } from "~/db/schema";

export const getLeaderboard = unstable_cache(
  async () => {
    const wins = db
      .select({
        id: votes.votedForId,
        total: count().as("wins"),
      })
      .from(votes)
      .groupBy(votes.votedForId)
      .as("wins_by_character");

    const losses = db
      .select({
        id: votes.votedAgainstId,
        total: count().as("losses"),
      })
      .from(votes)
      .groupBy(votes.votedAgainstId)
      .as("losses_by_character");

    return db
      .select({
        id: waifus.id,
        name: waifus.name,
        url: waifus.url,
        image: waifus.image,
        imageCustom: waifus.imageCustom,
        wins: sql<number>`coalesce(${wins.total}, 0)`.mapWith(Number),
        losses: sql<number>`coalesce(${losses.total}, 0)`.mapWith(Number),
      })
      .from(waifus)
      .leftJoin(wins, eq(wins.id, waifus.id))
      .leftJoin(losses, eq(losses.id, waifus.id));
  },
  ["standings"],
  { revalidate: 30 },
);

export type LeaderboardCharacter = Awaited<
  ReturnType<typeof getLeaderboard>
>[number];
