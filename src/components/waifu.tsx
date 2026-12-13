import Link from "next/link";

import type { MatchupCharacter } from "~/validators/pair";
import { CharacterImage } from "./character-image";
import { Button } from "./ui/button";

interface WaifuListingProps {
  waifu: MatchupCharacter;
  disabled: boolean;
  onVote: () => void;
}

const WaifuListing: React.FC<WaifuListingProps> = ({
  waifu,
  disabled,
  onVote,
}) => {
  return (
    <div className="flex w-72 flex-col items-center justify-center gap-4 transition-opacity duration-300 ease-in-out">
      <h2 className="line-clamp-1 max-w-xs text-center text-2xl font-medium text-ellipsis capitalize">
        {waifu.name}
      </h2>

      <Link
        href={waifu.url}
        target="_blank"
        rel="noopener noreferrer"
        prefetch={false}
        className="relative h-96 w-full transition-all duration-300 ease-in-out hover:-translate-y-2 hover:scale-105"
      >
        <CharacterImage
          src={waifu.imageCustom ?? waifu.image}
          alt={waifu.name}
          width={288}
          height={384}
          loading="eager"
          className="animate-fade-in pixelated size-full rounded-md object-cover object-top"
        />
      </Link>

      <Button
        onClick={onVote}
        disabled={disabled}
        variant="matchup"
        size="lg"
        className="w-full border-white"
        type="button"
        aria-label={`Vote for ${waifu.name}`}
      >
        Vote
      </Button>
    </div>
  );
};

export { WaifuListing };
