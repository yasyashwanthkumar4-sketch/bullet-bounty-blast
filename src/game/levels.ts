export type Vec = { x: number; y: number };
export type Seg = { x1: number; y1: number; x2: number; y2: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Circle = { x: number; y: number; r: number };

export const W = 800;
export const H = 600;
export const WALL = 18;

export type Target = Circle & { move?: { axis: "x" | "y"; range: number; speed: number } };

export type Level = {
  id: number;
  name: string;
  hint: string;
  spawn: Vec;
  rects: Rect[];
  ramps: Seg[];
  circles: Circle[];
  targets: Target[];
  coins?: Circle[];
  shield?: { x: number; y: number; w: number; h: number; range: number; speed: number };
  portals?: [Circle, Circle];
  wells?: { x: number; y: number; r: number; strength: number }[];
};

export function rectSegs(r: Rect): Seg[] {
  return [
    { x1: r.x, y1: r.y, x2: r.x + r.w, y2: r.y },
    { x1: r.x + r.w, y1: r.y, x2: r.x + r.w, y2: r.y + r.h },
    { x1: r.x + r.w, y1: r.y + r.h, x2: r.x, y2: r.y + r.h },
    { x1: r.x, y1: r.y + r.h, x2: r.x, y2: r.y },
  ];
}

const border: Rect[] = [
  { x: 0, y: 0, w: W, h: WALL },
  { x: 0, y: H - WALL, w: W, h: WALL },
  { x: 0, y: 0, w: WALL, h: H },
  { x: W - WALL, y: 0, w: WALL, h: H },
];

export const LEVELS: Level[] = [
  {
    id: 1,
    name: "First Ricochet",
    hint: "Bank the shot off the ceiling to reach the target behind the wall.",
    spawn: { x: 90, y: 470 },
    rects: [...border, { x: 390, y: 210, w: 26, h: 372 }],
    ramps: [],
    circles: [],
    targets: [{ x: 620, y: 470, r: 22 }],
  },
  {
    id: 2,
    name: "Double Bank",
    hint: "Two targets, angled ramps. One bullet, two kills.",
    spawn: { x: 400, y: 520 },
    rects: [...border, { x: 250, y: 250, w: 300, h: 26 }],
    ramps: [
      { x1: 18, y1: 250, x2: 210, y2: 100 },
      { x1: 782, y1: 250, x2: 590, y2: 100 },
    ],
    circles: [{ x: 400, y: 120, r: 40 }],
    targets: [
      { x: 110, y: 430, r: 20 },
      { x: 690, y: 430, r: 20 },
    ],
  },
  {
    id: 3,
    name: "Moving Shield",
    hint: "Time your shot — the shield patrols the corridor.",
    spawn: { x: 400, y: 530 },
    rects: [...border, { x: 0, y: 300, w: 250, h: 24 }, { x: 550, y: 300, w: 250, h: 24 }],
    ramps: [],
    circles: [],
    targets: [
      { x: 200, y: 130, r: 20 },
      { x: 600, y: 130, r: 20 },
    ],
    shield: { x: 250, y: 300, w: 150, h: 24, range: 300, speed: 150 },
  },
  {
    id: 4,
    name: "Portal Run",
    hint: "Enter the cyan portal, exit the purple one with full speed.",
    spawn: { x: 110, y: 520 },
    rects: [...border, { x: 380, y: 18, w: 26, h: 330 }, { x: 380, y: 430, w: 26, h: 152 }],
    ramps: [{ x1: 620, y1: 582, x2: 782, y2: 430 }],
    circles: [{ x: 200, y: 200, r: 46 }],
    targets: [
      { x: 620, y: 140, r: 20 },
      { x: 700, y: 330, r: 20 },
    ],
  },
  {
    id: 5,
    name: "Gravity Well",
    hint: "The black hole bends everything. Aim wide.",
    spawn: { x: 100, y: 520 },
    rects: [...border, { x: 300, y: 500, w: 200, h: 24 }],
    ramps: [
      { x1: 18, y1: 200, x2: 160, y2: 60 },
      { x1: 782, y1: 200, x2: 640, y2: 60 },
    ],
    circles: [],
    targets: [
      { x: 700, y: 520, r: 20 },
      { x: 400, y: 90, r: 20 },
      { x: 120, y: 300, r: 20 },
    ],
    wells: [{ x: 400, y: 300, r: 150, strength: 260000 }],
  },
  {
    id: 6,
    name: "The Funnel",
    hint: "Thread the needle between the ramps, then bank down to the targets.",
    spawn: { x: 400, y: 70 },
    rects: [...border, { x: 250, y: 300, w: 300, h: 22 }],
    ramps: [
      { x1: 150, y1: 200, x2: 330, y2: 280 },
      { x1: 650, y1: 200, x2: 470, y2: 280 },
    ],
    circles: [{ x: 400, y: 480, r: 34 }],
    targets: [
      { x: 120, y: 520, r: 20 },
      { x: 680, y: 520, r: 20 },
    ],
  },
  {
    id: 7,
    name: "Portal Maze",
    hint: "Chain both portals — the exit flings you across the map.",
    spawn: { x: 90, y: 90 },
    rects: [
      ...border,
      { x: 250, y: 18, w: 24, h: 400 },
      { x: 520, y: 182, w: 24, h: 400 },
    ],
    ramps: [{ x1: 274, y1: 500, x2: 420, y2: 582 }],
    circles: [{ x: 660, y: 120, r: 36 }],
    targets: [
      { x: 400, y: 120, r: 20 },
      { x: 700, y: 500, r: 20 },
      { x: 120, y: 480, r: 20 },
    ],
    portals: [
      { x: 120, y: 300, r: 28 },
      { x: 400, y: 480, r: 28 },
    ],
  },
  {
    id: 8,
    name: "Twin Shields",
    hint: "Two patrols, one gap. Shoot when both shields slide away.",
    spawn: { x: 400, y: 540 },
    rects: [
      ...border,
      { x: 0, y: 220, w: 300, h: 22 },
      { x: 500, y: 220, w: 300, h: 22 },
      { x: 0, y: 400, w: 300, h: 22 },
      { x: 500, y: 400, w: 300, h: 22 },
    ],
    ramps: [],
    circles: [],
    targets: [
      { x: 120, y: 120, r: 20 },
      { x: 680, y: 120, r: 20 },
      { x: 400, y: 310, r: 18 },
    ],
    shield: { x: 300, y: 220, w: 120, h: 22, range: 200, speed: 220 },
  },
  {
    id: 9,
    name: "Orbital Decay",
    hint: "Two gravity wells. Sling the bullet around them like a comet.",
    spawn: { x: 700, y: 520 },
    rects: [...border, { x: 360, y: 250, w: 80, h: 100 }],
    ramps: [{ x1: 18, y1: 582, x2: 180, y2: 470 }],
    circles: [],
    targets: [
      { x: 100, y: 100, r: 20 },
      { x: 700, y: 100, r: 20 },
      { x: 100, y: 520, r: 20 },
    ],
    wells: [
      { x: 260, y: 300, r: 130, strength: 300000 },
      { x: 560, y: 300, r: 130, strength: -180000 },
    ],
  },
  {
    id: 10,
    name: "Grand Finale",
    hint: "Everything at once: portals, a shield, and a hungry black hole.",
    spawn: { x: 90, y: 520 },
    rects: [
      ...border,
      { x: 380, y: 18, w: 24, h: 240 },
      { x: 380, y: 380, w: 24, h: 202 },
    ],
    ramps: [{ x1: 560, y1: 582, x2: 782, y2: 460 }],
    circles: [{ x: 220, y: 180, r: 40 }],
    targets: [
      { x: 620, y: 120, r: 20 },
      { x: 700, y: 330, r: 20 },
      { x: 480, y: 520, r: 18 },
      { x: 160, y: 420, r: 18 },
    ],
    shield: { x: 404, y: 258, w: 140, h: 22, range: 240, speed: 180 },
    portals: [
      { x: 140, y: 300, r: 28 },
      { x: 600, y: 480, r: 28 },
    ],
    wells: [{ x: 600, y: 240, r: 120, strength: 200000 }],
  },
];

LEVELS[3]!.portals = [
  { x: 180, y: 430, r: 30 },
  { x: 560, y: 520, r: 30 },
];

// Bonus coins & moving targets — coins are optional pickups worth 10 each.
LEVELS[0]!.coins = [{ x: 400, y: 110, r: 10 }];
LEVELS[1]!.coins = [{ x: 400, y: 60, r: 10 }];
LEVELS[1]!.targets.forEach((t) => (t.move = { axis: "y", range: 70, speed: 90 }));
LEVELS[2]!.coins = [
  { x: 80, y: 80, r: 10 },
  { x: 720, y: 80, r: 10 },
];
LEVELS[4]!.coins = [
  { x: 400, y: 300, r: 10 },
  { x: 220, y: 120, r: 10 },
];
LEVELS[5]!.coins = [{ x: 400, y: 160, r: 10 }];
LEVELS[5]!.targets.forEach((t) => (t.move = { axis: "x", range: 60, speed: 110 }));
LEVELS[6]!.coins = [
  { x: 400, y: 300, r: 10 },
  { x: 90, y: 200, r: 10 },
];
LEVELS[7]!.coins = [{ x: 400, y: 90, r: 10 }];
LEVELS[8]!.coins = [
  { x: 400, y: 90, r: 10 },
  { x: 400, y: 520, r: 10 },
];
LEVELS[9]!.coins = [
  { x: 250, y: 300, r: 10 },
  { x: 700, y: 90, r: 10 },
];
LEVELS[9]!.targets[0]!.move = { axis: "y", range: 60, speed: 100 };

export type Sim = {
  p: Vec;
  v: Vec;
  bounces: number;
  portalCool: number;
  dead: boolean;
};

export type Geo = {
  segs: Seg[];
  circles: Circle[];
  portals?: [Circle, Circle] | undefined;
  wells?: { x: number; y: number; r: number; strength: number }[] | undefined;
};

export function buildGeo(level: Level, shieldOffset: number): Geo {
  const segs: Seg[] = [];
  for (const r of level.rects) segs.push(...rectSegs(r));
  segs.push(...level.ramps);
  if (level.shield) {
    const s = level.shield;
    segs.push(...rectSegs({ x: s.x + shieldOffset, y: s.y, w: s.w, h: s.h }));
  }
  return { segs, circles: level.circles, portals: level.portals, wells: level.wells };
}

function closestOnSeg(p: Vec, s: Seg): Vec {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: s.x1 + t * dx, y: s.y1 + t * dy };
}

export const BULLET_R = 7;

/** Advances one sub-step. Returns "bounce" when a surface was hit. */
export function step(sim: Sim, geo: Geo, dt: number): "none" | "bounce" | "portal" {
  if (geo.wells) {
    for (const w of geo.wells) {
      const dx = w.x - sim.p.x;
      const dy = w.y - sim.p.y;
      const d2 = Math.max(400, dx * dx + dy * dy);
      const d = Math.sqrt(d2);
      const a = w.strength / d2;
      sim.v.x += (dx / d) * a * dt;
      sim.v.y += (dy / d) * a * dt;
    }
  }

  sim.p.x += sim.v.x * dt;
  sim.p.y += sim.v.y * dt;
  sim.portalCool = Math.max(0, sim.portalCool - dt);

  let result: "none" | "bounce" | "portal" = "none";

  if (geo.portals && sim.portalCool <= 0) {
    const [a, b] = geo.portals;
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as [Circle, Circle][]) {
      const dx = sim.p.x - from.x;
      const dy = sim.p.y - from.y;
      if (dx * dx + dy * dy < from.r * from.r) {
        const sp = Math.hypot(sim.v.x, sim.v.y) || 1;
        sim.p.x = to.x + (sim.v.x / sp) * (to.r + BULLET_R + 2);
        sim.p.y = to.y + (sim.v.y / sp) * (to.r + BULLET_R + 2);
        sim.portalCool = 0.25;
        return "portal";
      }
    }
  }

  for (const s of geo.segs) {
    const c = closestOnSeg(sim.p, s);
    let nx = sim.p.x - c.x;
    let ny = sim.p.y - c.y;
    let d = Math.hypot(nx, ny);
    if (d < BULLET_R) {
      if (d < 0.0001) {
        nx = -sim.v.x;
        ny = -sim.v.y;
        d = Math.hypot(nx, ny) || 1;
      }
      nx /= d;
      ny /= d;
      const dot = sim.v.x * nx + sim.v.y * ny;
      if (dot < 0) {
        sim.v.x -= 2 * dot * nx;
        sim.v.y -= 2 * dot * ny;
        sim.bounces++;
        result = "bounce";
      }
      sim.p.x = c.x + nx * (BULLET_R + 0.5);
      sim.p.y = c.y + ny * (BULLET_R + 0.5);
    }
  }

  for (const o of geo.circles) {
    let nx = sim.p.x - o.x;
    let ny = sim.p.y - o.y;
    const d = Math.hypot(nx, ny) || 1;
    if (d < o.r + BULLET_R) {
      nx /= d;
      ny /= d;
      const dot = sim.v.x * nx + sim.v.y * ny;
      if (dot < 0) {
        sim.v.x -= 2 * dot * nx;
        sim.v.y -= 2 * dot * ny;
        sim.bounces++;
        result = "bounce";
      }
      sim.p.x = o.x + nx * (o.r + BULLET_R + 0.5);
      sim.p.y = o.y + ny * (o.r + BULLET_R + 0.5);
    }
  }

  return result;
}

export function predict(
  start: Vec,
  vel: Vec,
  geo: Geo,
  maxBounces: number,
): { pts: Vec[]; } {
  const sim: Sim = { p: { ...start }, v: { ...vel }, bounces: 0, portalCool: 0, dead: false };
  const pts: Vec[] = [{ ...sim.p }];
  const dt = 1 / 240;
  for (let i = 0; i < 2400; i++) {
    step(sim, geo, dt);
    if (i % 3 === 0) pts.push({ ...sim.p });
    if (sim.bounces > maxBounces) break;
  }
  return { pts };
}
