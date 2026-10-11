import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Coins,
  Crosshair,
  Film,
  Gauge,
  Home,
  Lock,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
  Target as TargetIcon,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import {
  BULLET_R,
  H,
  LEVELS,
  W,
  buildGeo,
  predict,
  rectSegs,
  step,
  type Level,
  type Sim,
  type Vec,
} from "@/game/levels";
import { SKINS, TRAILS } from "@/game/cosmetics";
import { setMuted, sfx } from "@/game/audio";
import { NeonButton, Modal } from "./ui";

const SPEED = 780;
const LIFETIME = 8;
const STORE_KEY = "one-bullet-bounty-v1";

type Save = {
  coins: number;
  unlocked: number;
  best: number;
  ownedSkins: string[];
  ownedTrails: string[];
  skin: string;
  trail: string;
  stars: Record<number, number>;
};

const DEFAULT_SAVE: Save = {
  coins: 0,
  unlocked: 1,
  best: 0,
  ownedSkins: ["gold"],
  ownedTrails: ["none"],
  skin: "gold",
  trail: "none",
  stars: {},
};

type Phase = "aim" | "fly" | "win" | "lose";
type Screen = "menu" | "play";

type Particle = { x: number; y: number; vx: number; vy: number; life: number; hue: number };

type Runtime = {
  sim: Sim | null;
  targets: {
    x: number;
    y: number;
    r: number;
    alive: boolean;
    pulse: number;
    cx: number;
    cy: number;
    move?: { axis: "x" | "y"; range: number; speed: number };
  }[];
  coins: { x: number; y: number; r: number; taken: boolean }[];
  coinsGot: number;
  particles: Particle[];
  trail: { x: number; y: number; life: number }[];
  shieldT: number;
  flyTime: number;
  aim: Vec | null;
  phase: Phase;
  shake: number;
};

/** Ping-pong offset 0..range..0 for a moving part. */
function pingpong(range: number, speed: number, t: number): number {
  const period = (range * 2) / speed;
  const tt = t % period;
  return tt < period / 2 ? tt * speed : (period - tt) * speed;
}

function loadSave(): Save {
  if (typeof window === "undefined") return DEFAULT_SAVE;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return DEFAULT_SAVE;
    return { ...DEFAULT_SAVE, ...(JSON.parse(raw) as Partial<Save>) };
  } catch {
    return DEFAULT_SAVE;
  }
}

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [save, setSave] = useState<Save>(DEFAULT_SAVE);
  const [screen, setScreen] = useState<Screen>("menu");
  const [levelIdx, setLevelIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("aim");
  const [muted, setMutedState] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [extraBullets, setExtraBullets] = useState(0);
  const [laserGuide, setLaserGuide] = useState(false);
  const [adPlayer, setAdPlayer] = useState<null | { label: string; onDone: () => void }>(null);
  const [adProgress, setAdProgress] = useState(0);
  const [interstitial, setInterstitial] = useState(false);
  const [skipIn, setSkipIn] = useState(3);
  const [doubled, setDoubled] = useState(false);
  const [lastStars, setLastStars] = useState(0);
  const [lastReward, setLastReward] = useState(100);
  const [lastCoinsGot, setLastCoinsGot] = useState(0);
  const [bounces, setBounces] = useState(0);
  const sessionCount = useRef(0);

  const level: Level = LEVELS[levelIdx] ?? LEVELS[0]!;
  const skin = SKINS.find((s) => s.id === save.skin) ?? SKINS[0]!;
  const trail = TRAILS.find((t) => t.id === save.trail) ?? TRAILS[0]!;

  const rt = useRef<Runtime>({
    sim: null,
    targets: [],
    coins: [],
    coinsGot: 0,
    particles: [],
    trail: [],
    shieldT: 0,
    flyTime: 0,
    aim: null,
    phase: "aim",
    shake: 0,
  });

  useEffect(() => {
    setSave(loadSave());
  }, []);

  const persist = useCallback((updater: (s: Save) => Save) => {
    setSave((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  const resetLevel = useCallback(
    (idx: number) => {
      const lv = LEVELS[idx] ?? LEVELS[0]!;
      rt.current.sim = null;
      rt.current.targets = lv.targets.map((t) => ({ ...t, alive: true, pulse: 0, cx: t.x, cy: t.y }));
      rt.current.coins = (lv.coins ?? []).map((c) => ({ ...c, taken: false }));
      rt.current.coinsGot = 0;
      rt.current.particles = [];
      rt.current.trail = [];
      rt.current.shieldT = 0;
      rt.current.flyTime = 0;
      rt.current.aim = null;
      rt.current.phase = "aim";
      setPhase("aim");
      setBounces(0);
      setDoubled(false);
      setLaserGuide(false);
      setExtraBullets(0);
    },
    [],
  );

  const maybeInterstitial = useCallback(() => {
    sessionCount.current += 1;
    if (sessionCount.current % 3 === 0) {
      setSkipIn(3);
      setInterstitial(true);
    }
  }, []);

  const startLevel = useCallback(
    (idx: number) => {
      setLevelIdx(idx);
      resetLevel(idx);
      setScreen("play");
      sfx.unlockAudio();
    },
    [resetLevel],
  );

  // Interstitial countdown
  useEffect(() => {
    if (!interstitial) return;
    const id = window.setInterval(() => setSkipIn((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [interstitial]);

  // Simulated ad player
  useEffect(() => {
    if (!adPlayer) return;
    setAdProgress(0);
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / 5000);
      setAdProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
      else {
        const cb = adPlayer.onDone;
        setAdPlayer(null);
        sfx.coin();
        cb();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [adPlayer]);

  const explode = (x: number, y: number, hue: number) => {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 260;
      rt.current.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.7 + Math.random() * 0.4,
        hue,
      });
    }
    rt.current.shake = 10;
  };

  const finish = useCallback(
    (won: boolean) => {
      rt.current.phase = won ? "win" : "lose";
      setPhase(won ? "win" : "lose");
      if (won) {
        sfx.win();
        const b = rt.current.sim?.bounces ?? 0;
        const stars = b <= 2 ? 3 : b <= 5 ? 2 : 1;
        const got = rt.current.coinsGot;
        const reward = 60 + stars * 20 + got * 10;
        setLastStars(stars);
        setLastReward(reward);
        setLastCoinsGot(got);
        const id = (LEVELS[levelIdx] ?? LEVELS[0]!).id;
        persist((s) => ({
          ...s,
          coins: s.coins + reward,
          unlocked: Math.max(s.unlocked, Math.min(LEVELS.length, levelIdx + 2)),
          best: Math.max(s.best, levelIdx + 1),
          stars: { ...s.stars, [id]: Math.max(s.stars[id] ?? 0, stars) },
        }));
      } else {
        sfx.lose();
      }
      maybeInterstitial();
    },
    [levelIdx, maybeInterstitial, persist],
  );

  // Main loop
  useEffect(() => {
    if (screen !== "play") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    let running = true;

    const render = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = rt.current;

      // shield motion
      r.shieldT += dt;
      let shieldOffset = 0;
      if (level.shield) {
        const s = level.shield;
        const period = (s.range * 2) / s.speed;
        const t = r.shieldT % period;
        shieldOffset = t < period / 2 ? (t * s.speed) : (period - t) * s.speed;
      }
      const geo = buildGeo(level, shieldOffset);

      // moving targets
      for (const t of r.targets) {
        if (!t.move) continue;
        const off = pingpong(t.move.range, t.move.speed, r.shieldT) - t.move.range / 2;
        t.cx = t.move.axis === "x" ? t.x + off : t.x;
        t.cy = t.move.axis === "y" ? t.y + off : t.y;
      }

      // physics
      if (r.phase === "fly" && r.sim) {
        const sub = 8;
        for (let i = 0; i < sub; i++) {
          const res = step(r.sim, geo, dt / sub);
          if (res === "bounce") sfx.bounce();
          if (res === "portal") sfx.portal();
          for (const t of r.targets) {
            if (!t.alive) continue;
            if (Math.hypot(t.cx - r.sim.p.x, t.cy - r.sim.p.y) < t.r + BULLET_R) {
              t.alive = false;
              explode(t.cx, t.cy, 45);
              sfx.hit();
              r.flyTime = 0;
            }
          }
          for (const c of r.coins) {
            if (c.taken) continue;
            if (Math.hypot(c.x - r.sim.p.x, c.y - r.sim.p.y) < c.r + BULLET_R) {
              c.taken = true;
              r.coinsGot += 1;
              explode(c.x, c.y, 50);
              r.shake = 3;
              sfx.coin();
            }
          }
        }
        setBounces(r.sim.bounces);
        r.trail.push({ x: r.sim.p.x, y: r.sim.p.y, life: 0.5 });
        if (r.trail.length > 90) r.trail.shift();
        r.flyTime += dt;

        if (r.targets.every((t) => !t.alive)) {
          finish(true);
        } else if (r.flyTime > LIFETIME) {
          explode(r.sim.p.x, r.sim.p.y, 200);
          r.sim = null;
          finish(false);
        }
      }

      for (const t of r.trail) t.life -= dt;
      r.trail = r.trail.filter((t) => t.life > 0);
      for (const p of r.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
      }
      r.particles = r.particles.filter((p) => p.life > 0);
      r.shake = Math.max(0, r.shake - dt * 40);

      draw(ctx, level, r, geo, skin, trail, laserGuide);
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [screen, level, skin, trail, laserGuide, finish]);

  const toLogical = (e: { clientX: number; clientY: number }): Vec => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (rt.current.phase !== "aim") return;
    rt.current.aim = toLogical(e);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (rt.current.phase !== "aim") return;
    sfx.unlockAudio();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    rt.current.aim = toLogical(e);
  };

  const fire = () => {
    const r = rt.current;
    if (r.phase !== "aim" || !r.aim) return;
    const dx = r.aim.x - level.spawn.x;
    const dy = r.aim.y - level.spawn.y;
    const d = Math.hypot(dx, dy) || 1;
    r.sim = {
      p: { ...level.spawn },
      v: { x: (dx / d) * SPEED, y: (dy / d) * SPEED },
      bounces: 0,
      portalCool: 0,
      dead: false,
    };
    r.flyTime = 0;
    r.trail = [];
    r.phase = "fly";
    setPhase("fly");
    sfx.fire();
  };

  const onPointerUp = () => {
    if (rt.current.phase === "aim" && rt.current.aim) fire();
  };

  const retry = () => {
    sfx.click();
    resetLevel(levelIdx);
  };

  const revive = () => {
    const r = rt.current;
    r.sim = null;
    r.trail = [];
    r.flyTime = 0;
    r.phase = "aim";
    setPhase("aim");
    setExtraBullets((b) => b + 1);
  };

  const nextLevel = () => {
    sfx.click();
    if (levelIdx + 1 < LEVELS.length) startLevel(levelIdx + 1);
    else setScreen("menu");
  };

  const buy = (kind: "skin" | "trail", id: string, price: number) => {
    persist((s) => {
      const owned = kind === "skin" ? s.ownedSkins : s.ownedTrails;
      if (owned.includes(id)) {
        return kind === "skin" ? { ...s, skin: id } : { ...s, trail: id };
      }
      if (s.coins < price) return s;
      return kind === "skin"
        ? { ...s, coins: s.coins - price, ownedSkins: [...s.ownedSkins, id], skin: id }
        : { ...s, coins: s.coins - price, ownedTrails: [...s.ownedTrails, id], trail: id };
    });
    sfx.coin();
  };

  const toggleMute = () => {
    setMutedState((m) => {
      setMuted(!m);
      return !m;
    });
    sfx.click();
  };

  const aliveCount = rt.current.targets.filter((t) => t.alive).length;

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      <div className="mx-auto max-w-5xl px-3 pt-3 sm:px-4">
        {/* HUD */}
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-surface p-3 sm:flex sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet">
              <Crosshair className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-black tracking-tight sm:text-lg">
                One-Bullet Bounty
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {screen === "play" ? `Level ${level.id} · ${level.name}` : "Select a level"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-sm font-bold text-gold">
              <Coins className="h-4 w-4" /> {save.coins}
            </span>
            <span className="hidden items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-sm font-bold text-neon sm:inline-flex">
              <Trophy className="h-4 w-4" /> {save.best}
            </span>
            <IconBtn label="Shop" onClick={() => { sfx.click(); setShopOpen(true); }}>
              <ShoppingBag className="h-4 w-4" />
            </IconBtn>
            {screen === "play" ? (
              <>
                <IconBtn label="Reset level" onClick={retry}>
                  <RotateCcw className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Menu" onClick={() => { sfx.click(); setScreen("menu"); }}>
                  <Home className="h-4 w-4" />
                </IconBtn>
              </>
            ) : null}
            <IconBtn label={muted ? "Unmute" : "Mute"} onClick={toggleMute}>
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </IconBtn>
          </div>
        </header>

        {screen === "menu" ? (
          <>
            <Link
              to="/breakout"
              className="mt-4 flex items-center justify-between rounded-2xl border border-violet bg-surface p-4 transition-all hover:shadow-[0_0_30px_-12px_var(--violet)]"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-violet">Bonus Game</p>
                <p className="font-black">Neon Breakout</p>
                <p className="text-xs text-muted-foreground">Smash bricks wave after wave</p>
              </div>
              <span className="rounded-lg bg-violet px-3 py-1.5 text-sm font-bold">Play</span>
            </Link>
            <Link
              to="/runner"
              className="mt-3 flex items-center justify-between rounded-2xl border border-neon bg-surface p-4 transition-all hover:shadow-[0_0_30px_-12px_var(--neon)]"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-neon">Bonus Game</p>
                <p className="font-black">Neon Dash</p>
                <p className="text-xs text-muted-foreground">Endless run · coins go to your wallet</p>
              </div>
              <span className="rounded-lg bg-neon px-3 py-1.5 text-sm font-bold">Play</span>
            </Link>
            <LevelSelect save={save} onPick={startLevel} />
          </>

        ) : (
          <div className="mt-3">
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_0_60px_-30px_var(--neon)]">
              <canvas
                ref={canvasRef}
                width={W}
                height={H}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                className="block w-full touch-none select-none"
                style={{ aspectRatio: `${W} / ${H}` }}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <p className="text-xs text-muted-foreground">
                {phase === "aim"
                  ? `${level.hint} Drag on the arena to aim, release to fire.`
                  : phase === "fly"
                    ? `Bullet live · ${bounces} bounces · ${aliveCount} target(s) left`
                    : "Round over."}
              </p>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-bold">
                  <TargetIcon className="h-3.5 w-3.5 text-neon" /> {aliveCount} left
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-bold">
                  <Gauge className="h-3.5 w-3.5 text-violet" /> {bounces} bounces
                </span>
                {extraBullets > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-bold text-gold">
                    <Zap className="h-3.5 w-3.5" /> +{extraBullets} bullet
                  </span>
                ) : null}
                {phase === "aim" && !laserGuide ? (
                  <NeonButton
                    variant="ghost"
                    className="px-3 py-1.5 text-xs"
                    onClick={() =>
                      setAdPlayer({
                        label: "Full Trajectory Laser Guide",
                        onDone: () => setLaserGuide(true),
                      })
                    }
                  >
                    <Film className="h-3.5 w-3.5" /> Watch Ad: Laser Guide
                  </NeonButton>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Victory */}
      <Modal open={phase === "win" && screen === "play"}>
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gold animate-pop">
            <Trophy className="h-7 w-7 text-neon-foreground" />
          </div>
          <h2 className="mt-3 text-2xl font-black">Level Cleared!</h2>
          <p className="mt-2 text-3xl tracking-widest text-gold animate-pop">
            {"★".repeat(lastStars)}
            <span className="text-muted-foreground">{"★".repeat(3 - lastStars)}</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {bounces} bounces · {lastCoinsGot} bonus coins grabbed
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-surface-2 px-4 py-2 font-black text-gold">
            <Coins className="h-5 w-5" /> +{doubled ? lastReward * 2 : lastReward} Coins
          </p>
          <div className="mt-5 grid gap-2">
            {!doubled ? (
              <NeonButton
                variant="violet"
                onClick={() =>
                  setAdPlayer({
                    label: "Double Coins (2x)",
                    onDone: () => {
                      setDoubled(true);
                      persist((s) => ({ ...s, coins: s.coins + lastReward }));
                    },
                  })
                }
              >
                <Film className="h-4 w-4" /> Watch Ad to Double Coins (2x)
              </NeonButton>
            ) : null}
            <NeonButton onClick={nextLevel}>
              {levelIdx + 1 < LEVELS.length ? "Next Level" : "Back to Levels"}
            </NeonButton>
            <NeonButton variant="ghost" onClick={retry}>
              <RotateCcw className="h-4 w-4" /> Replay
            </NeonButton>
          </div>
        </div>
      </Modal>

      {/* Game over */}
      <Modal open={phase === "lose" && screen === "play"}>
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger animate-pop">
            <X className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-2xl font-black">Out of Ammo</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The bullet ran dry with targets still standing.
          </p>
          <div className="mt-5 grid gap-2">
            <NeonButton
              variant="violet"
              onClick={() =>
                setAdPlayer({ label: "Extra Bullet Revive", onDone: revive })
              }
            >
              <Film className="h-4 w-4" /> Watch Ad to Revive (+1 Bullet)
            </NeonButton>
            <NeonButton onClick={retry}>
              <RotateCcw className="h-4 w-4" /> Retry Level
            </NeonButton>
            <NeonButton variant="ghost" onClick={() => { sfx.click(); setScreen("menu"); }}>
              <Home className="h-4 w-4" /> Level Select
            </NeonButton>
          </div>
        </div>
      </Modal>

      {/* Shop */}
      <Modal open={shopOpen} onClose={() => { sfx.click(); setShopOpen(false); }} wide>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">Bounty Shop</h2>
          <span className="inline-flex items-center gap-1.5 font-bold text-gold">
            <Coins className="h-4 w-4" /> {save.coins}
          </span>
        </div>
        <h3 className="mt-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Bullet Skins
        </h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {SKINS.map((s) => {
            const owned = save.ownedSkins.includes(s.id);
            return (
              <ShopRow
                key={s.id}
                name={s.name}
                price={s.price}
                owned={owned}
                equipped={save.skin === s.id}
                affordable={save.coins >= s.price}
                swatch={s.core}
                onClick={() => buy("skin", s.id, s.price)}
              />
            );
          })}
        </div>
        <h3 className="mt-5 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Bullet Trails
        </h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {TRAILS.map((t) => (
            <ShopRow
              key={t.id}
              name={t.name}
              price={t.price}
              owned={save.ownedTrails.includes(t.id)}
              equipped={save.trail === t.id}
              affordable={save.coins >= t.price}
              swatch={t.color}
              onClick={() => buy("trail", t.id, t.price)}
            />
          ))}
        </div>
      </Modal>

      {/* Simulated ad player */}
      <Modal open={!!adPlayer}>
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Ad Playing...
          </p>
          <div className="mt-3 grid h-40 place-items-center rounded-xl border border-border bg-surface-2">
            <div className="text-center">
              <Film className="mx-auto h-9 w-9 text-violet" />
              <p className="mt-2 text-sm font-bold">Sponsored Video</p>
              <p className="text-xs text-muted-foreground">{adPlayer?.label}</p>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full bg-neon transition-[width] duration-100"
              style={{ width: `${adProgress * 100}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Reward in {Math.max(0, Math.ceil(5 - adProgress * 5))}s
          </p>
        </div>
      </Modal>

      {/* Interstitial */}
      <Modal open={interstitial}>
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Ad Break
          </p>
          <div className="mt-3 grid h-48 place-items-center rounded-xl border border-border bg-surface-2">
            <div>
              <Sparkles className="mx-auto h-10 w-10 text-gold" />
              <p className="mt-2 text-lg font-black">Full-Screen Interstitial</p>
              <p className="text-xs text-muted-foreground">300x250 · Mock placement</p>
            </div>
          </div>
          <NeonButton
            className="mt-4 w-full"
            disabled={skipIn > 0}
            onClick={() => { sfx.click(); setInterstitial(false); }}
          >
            {skipIn > 0 ? `Skip in ${skipIn}s` : "Skip Ad"}
          </NeonButton>
        </div>
      </Modal>

      {/* Bottom banner */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-3 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-[50px] w-[80px] shrink-0 place-items-center rounded-md border border-dashed border-border text-[10px] font-bold text-muted-foreground sm:w-[120px]">
              320x50
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">Ad Space — 320x50 Banner</p>
              <p className="truncate text-[11px] text-muted-foreground">
                Your brand here · mock placement
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-md bg-surface-2 px-2 py-1 text-[10px] font-bold uppercase text-muted-foreground">
            Ad
          </span>
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface-2 text-foreground transition-all hover:bg-muted active:scale-95"
    >
      {children}
    </button>
  );
}

function ShopRow({
  name,
  price,
  owned,
  equipped,
  affordable,
  swatch,
  onClick,
}: {
  name: string;
  price: number;
  owned: boolean;
  equipped: boolean;
  affordable: boolean;
  swatch: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!owned && !affordable}
      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 p-3 text-left transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span
          className="h-6 w-6 shrink-0 rounded-full"
          style={{ backgroundColor: swatch, boxShadow: `0 0 12px ${swatch}` }}
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold">{name}</span>
          <span className="block text-[11px] text-muted-foreground">
            {equipped ? "Equipped" : owned ? "Tap to equip" : `${price} coins`}
          </span>
        </span>
      </span>
      {equipped ? (
        <Star className="h-4 w-4 shrink-0 text-gold" />
      ) : owned ? (
        <Zap className="h-4 w-4 shrink-0 text-neon" />
      ) : (
        <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
      )}
    </button>
  );
}

function LevelSelect({ save, onPick }: { save: Save; onPick: (i: number) => void }) {
  return (
    <div className="mt-4">
      <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
        Select Level
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LEVELS.map((lv, i) => {
          const locked = i + 1 > save.unlocked;
          return (
            <button
              key={lv.id}
              type="button"
              disabled={locked}
              onClick={() => onPick(i)}
              className="group rounded-2xl border border-border bg-surface p-4 text-left transition-all hover:border-neon hover:shadow-[0_0_30px_-12px_var(--neon)] active:scale-[0.98] disabled:opacity-40 disabled:hover:border-border disabled:hover:shadow-none"
            >
              <div className="flex items-center justify-between">
                <span className="text-3xl font-black text-neon">{lv.id}</span>
                {locked ? (
                  <Lock className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <TargetIcon className="h-5 w-5 text-violet" />
                )}
              </div>
              <p className="mt-2 font-bold">{lv.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">{lv.hint}</p>
              <div className="mt-2 flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-widest text-gold">
                  {lv.targets.length} targets · 1 bullet
                </p>
                <span className="text-sm tracking-widest text-gold" aria-label={`${save.stars[lv.id] ?? 0} stars`}>
                  {"★".repeat(save.stars[lv.id] ?? 0)}
                  <span className="text-muted-foreground">{"★".repeat(3 - (save.stars[lv.id] ?? 0))}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- rendering ---------------- */

function draw(
  ctx: CanvasRenderingContext2D,
  level: Level,
  r: Runtime,
  geo: ReturnType<typeof buildGeo>,
  skin: (typeof SKINS)[number],
  trailStyle: (typeof TRAILS)[number],
  laser: boolean,
) {
  ctx.save();
  if (r.shake > 0) {
    ctx.translate((Math.random() - 0.5) * r.shake, (Math.random() - 0.5) * r.shake);
  }
  ctx.fillStyle = "#12161f";
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // grid
  ctx.strokeStyle = "rgba(125,249,255,0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // gravity wells
  for (const w of level.wells ?? []) {
    const g = ctx.createRadialGradient(w.x, w.y, 4, w.x, w.y, w.r);
    g.addColorStop(0, "rgba(168,85,247,0.9)");
    g.addColorStop(0.5, "rgba(88,28,135,0.35)");
    g.addColorStop(1, "rgba(88,28,135,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b0712";
    ctx.beginPath();
    ctx.arc(w.x, w.y, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  // portals
  if (level.portals) {
    level.portals.forEach((p, i) => {
      const color = i === 0 ? "#22d3ee" : "#a855f7";
      ctx.save();
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 0.7, p.r, Date.now() / 900, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    });
  }

  // walls
  ctx.save();
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "rgba(125,249,255,0.55)";
  ctx.lineWidth = 2;
  for (const rect of level.rects) {
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  }
  if (level.shield) {
    const s = level.shield;
    const segs = geo.segs.slice(geo.segs.length - 4);
    const xs = segs.flatMap((sg) => [sg.x1, sg.x2]);
    const x = Math.min(...xs);
    ctx.fillStyle = "#7c3aed";
    ctx.strokeStyle = "#c4b5fd";
    ctx.fillRect(x, s.y, s.w, s.h);
    ctx.strokeRect(x, s.y, s.w, s.h);
  }
  ctx.strokeStyle = "rgba(196,181,253,0.8)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const sg of level.ramps) {
    ctx.beginPath();
    ctx.moveTo(sg.x1, sg.y1);
    ctx.lineTo(sg.x2, sg.y2);
    ctx.stroke();
  }
  for (const c of level.circles) {
    ctx.beginPath();
    ctx.fillStyle = "#334155";
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(125,249,255,0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // bonus coins
  for (const c of r.coins) {
    if (c.taken) continue;
    ctx.save();
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#facc15";
    const sc = 1 + Math.sin(Date.now() / 180 + c.x) * 0.12;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.r * Math.abs(Math.sin(Date.now() / 400 + c.y)) + 2, c.r * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // targets
  for (const t of r.targets) {
    if (!t.alive) continue;
    ctx.save();
    ctx.shadowColor = "#f43f5e";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(t.cx, t.cy, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff1f2";
    ctx.beginPath();
    ctx.arc(t.cx, t.cy, t.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.cx, t.cy, t.r + 6 + Math.sin(Date.now() / 220) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // launcher
  const sp = level.spawn;
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin.core;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // aim preview
  if (r.phase === "aim" && r.aim) {
    const dx = r.aim.x - sp.x;
    const dy = r.aim.y - sp.y;
    const d = Math.hypot(dx, dy) || 1;
    const vel = { x: (dx / d) * SPEED, y: (dy / d) * SPEED };
    const { pts } = predict(sp, vel, geo, laser ? 12 : 2);
    ctx.save();
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = laser ? 3 : 2;
    ctx.strokeStyle = laser ? "rgba(253,224,71,0.95)" : "rgba(125,249,255,0.8)";
    ctx.shadowColor = ctx.strokeStyle as string;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  }

  // trail
  r.trail.forEach((t, i) => {
    const alpha = Math.max(0, t.life / 0.5) * 0.9;
    let color = skin.glow;
    if (trailStyle.kind === "rainbow") color = `hsl(${(i * 8 + Date.now() / 6) % 360} 100% 60%)`;
    if (trailStyle.kind === "sparkle") color = i % 2 ? "#fff3a0" : "#ffffff";
    if (trailStyle.kind === "smoke") color = "#b0b6c3";
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const size = trailStyle.kind === "smoke" ? 6 - (t.life / 0.5) * 2 : 4 * (t.life / 0.5) + 1;
    ctx.beginPath();
    ctx.arc(t.x, t.y, Math.max(1, size), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // bullet
  if (r.sim) {
    ctx.save();
    ctx.shadowColor = skin.glow;
    ctx.shadowBlur = 22;
    ctx.fillStyle = skin.core;
    ctx.beginPath();
    ctx.arc(r.sim.p.x, r.sim.p.y, BULLET_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // particles
  for (const p of r.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = `hsl(${p.hue} 100% 60%)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// keeps rectSegs import used for geometry parity in level authoring
void rectSegs;
