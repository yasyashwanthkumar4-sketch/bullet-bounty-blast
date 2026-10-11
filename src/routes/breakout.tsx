import { createFileRoute } from "@tanstack/react-router";
import Breakout from "@/components/game/Breakout";

const title = "Neon Breakout — One-Bullet Bounty Arcade";
const description = "Smash neon bricks wave after wave in this bonus brick-breaker mini-game.";

export const Route = createFileRoute("/breakout")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Breakout,
});
