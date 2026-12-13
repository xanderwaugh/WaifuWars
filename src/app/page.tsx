import type { Metadata, NextPage } from "next";

import { Header } from "~/components/navbar";
import { Pair } from "~/components/waifu-pair";

const Home: NextPage = () => {
  return (
    <div className="z-0 flex min-h-screen flex-col items-center justify-between overflow-hidden py-16">
      <div className="flex flex-col items-center justify-center gap-1 pt-8 text-center">
        <h1 className="text-3xl md:text-4xl">Which Waifu is better?</h1>
      </div>

      <div className="min-h-144">
        <Pair />
      </div>

      <Header />
    </div>
  );
};

export default Home;

export const metadata: Metadata = {
  title: "Waifu Wars",
  description: "Vote for the best waifu!",
};

export const dynamic = "force-dynamic";
