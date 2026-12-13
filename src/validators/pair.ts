import { z } from "zod";

export const characterId = z.number().int().positive().max(2_147_483_647);

const characterSchema = z.object({
  id: characterId,
  name: z.string(),
  url: z.string(),
  image: z.string(),
  imageCustom: z.string().nullable(),
});

export const pairSchema = z.object({
  voteId: z.uuid(),
  waifu1: characterSchema,
  waifu2: characterSchema,
});

export type WaifuPair = z.infer<typeof pairSchema>;
export type MatchupCharacter = z.infer<typeof characterSchema>;
