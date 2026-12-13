"use server";

import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "~/db/client";
import { votes, waifus } from "~/db/schema";
import type { WaifuPair } from "~/validators/pair";
import { characterId } from "~/validators/pair";
import { ratelimit } from "./ratelimit";

const previousMatchup = z.tuple([characterId, characterId]).optional();

export async function getWaifuPair(previous?: [number, number]) {
  const excluded = previousMatchup.parse(previous);
  const [waifu1, waifu2] = await db
    .select({
      id: waifus.id,
      name: waifus.name,
      url: waifus.url,
      image: waifus.image,
      imageCustom: waifus.imageCustom,
    })
    .from(waifus)
    .orderBy(
      ...(excluded
        ? [sql`case when ${inArray(waifus.id, excluded)} then 1 else 0 end`]
        : []),
      sql`random()`,
    )
    .limit(2);

  if (!waifu1 || !waifu2) {
    throw new Error("At least two characters are needed for a matchup");
  }

  return { voteId: randomUUID(), waifu1, waifu2 } satisfies WaifuPair;
}

const voteInput = z
  .object({
    id: z.uuid(),
    selected: characterId,
    against: characterId,
  })
  .refine(({ selected, against }) => selected !== against);

export async function voteForPair(input: z.input<typeof voteInput>) {
  const parsed = voteInput.safeParse(input);
  if (!parsed.success) return { success: false, message: "Invalid matchup." };

  const { id, selected, against } = parsed.data;
  const [existing] = await db.select().from(votes).where(eq(votes.id, id));

  if (!existing) {
    if (!(await ratelimit(await headers(), "vote"))) {
      return {
        success: false,
        message: "Too many votes. Try again in a moment.",
      };
    }
    await db
      .insert(votes)
      .values({ id, votedForId: selected, votedAgainstId: against })
      .onConflictDoNothing({ target: votes.id });
  }

  const [recorded] = existing
    ? [existing]
    : await db.select().from(votes).where(eq(votes.id, id));
  if (
    recorded?.votedForId !== selected ||
    recorded.votedAgainstId !== against
  ) {
    return {
      success: false,
      message:
        "A vote was already recorded for this matchup. Skip to continue.",
    };
  }
  return { success: true };
}
