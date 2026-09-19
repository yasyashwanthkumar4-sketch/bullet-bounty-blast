export type Vec = { x: number; y: number };
export type Seg = { x1: number; y1: number; x2: number; y2: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Circle = { x: number; y: number; r: number };

export const W = 800;
export const H = 600;
export const WALL = 18;

export type Level = {
  id: number;
  name: string;
  hint: string;
  spawn: Vec;
  rects: Rect[];
  ramps: Seg[];
  circles: Circle[];
  targets: Circle[];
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
];

LEVELS[3]!.portals = [
  { x: 180, y: 430, r: 30 },
  { x: 560, y: 520, r: 30 },
];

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
