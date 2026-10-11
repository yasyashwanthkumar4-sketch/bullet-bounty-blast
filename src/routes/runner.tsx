import { createFileRoute } from "@tanstack/react-router";
import Runner from "@/components/game/Runner";

const title = "Neon Dash — One-Bullet Bounty Arcade";
const description = "Dodge trains, jump barriers and grab coins in this endless lane-running bonus mini-game.";

export const Route = createFileRoute("/runner")({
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
  component: Runner,
});
