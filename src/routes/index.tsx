import { createFileRoute } from "@tanstack/react-router";
import Game from "@/components/game/Game";

const title = "One-Bullet Bounty — Physics Ricochet Puzzle Game";
const description =
  "One bullet, infinite ricochets. Bank shots off walls, ramps, portals and black holes to wipe out every target across 5 arcade levels.";

export const Route = createFileRoute("/")({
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
  component: Index,
});

function Index() {
  return <Game />;
}
