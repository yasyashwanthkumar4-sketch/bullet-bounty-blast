export type Skin = {
  id: string;
  name: string;
  price: number;
  core: string;
  glow: string;
};

export type Trail = {
  id: string;
  name: string;
  price: number;
  kind: "none" | "rainbow" | "sparkle" | "smoke";
  color: string;
};

export const SKINS: Skin[] = [
  { id: "gold", name: "Classic Gold", price: 0, core: "#ffd75e", glow: "#ff9f1c" },
  { id: "laser", name: "Laser Beam", price: 300, core: "#ff4d6d", glow: "#ff0040" },
  { id: "plasma", name: "Neon Plasma", price: 500, core: "#7df9ff", glow: "#00e5ff" },
  { id: "fire", name: "Fireball", price: 800, core: "#ffb03a", glow: "#ff3d00" },
];

export const TRAILS: Trail[] = [
  { id: "none", name: "No Trail", price: 0, kind: "none", color: "#ffffff" },
  { id: "rainbow", name: "Rainbow Trail", price: 400, kind: "rainbow", color: "#ff00ff" },
  { id: "sparkle", name: "Sparkle Dust", price: 250, kind: "sparkle", color: "#fff3a0" },
  { id: "smoke", name: "Smoke Trail", price: 150, kind: "smoke", color: "#b0b6c3" },
];
