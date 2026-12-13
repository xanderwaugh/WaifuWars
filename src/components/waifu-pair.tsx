import { getWaifuPair } from "~/server/actions";
import { Matchup } from "./matchup";

export async function Pair() {
  return <Matchup initialPair={await getWaifuPair()} />;
}
