import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getWaifuPair } from "~/server/actions";
import { ratelimit } from "~/server/ratelimit";
import { characterId } from "~/validators/pair";

const queryId = z.coerce.number().pipe(characterId);

export async function GET(req: NextRequest) {
  if (!(await ratelimit(req.headers, "pair"))) {
    return NextResponse.json(null, { status: 429 });
  }

  const previous = req.nextUrl.searchParams.getAll("previous");
  if (!previous.length) return NextResponse.json(await getWaifuPair());

  const parsed = z.tuple([queryId, queryId]).safeParse(previous);
  if (!parsed.success) return NextResponse.json(null, { status: 400 });

  return NextResponse.json(await getWaifuPair(parsed.data));
}
