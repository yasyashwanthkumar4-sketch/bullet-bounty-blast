import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  Heart,
  Play,
  Trophy,
} from "lucide-react";
import { NeonButton, Modal } from "./ui";
import { sfx } from "@/game/audio";

const W = 800;
const H = 600;
const HORIZON = 160;
const GROUND = 540;
const NEAR = 170;
const Z_SPAWN = 1500;
const LANE_W = 180;
const BEST_KEY = "one-bullet-bounty-runner-best";
const STORE_KEY = "one-bullet-bounty-v1";

type Kind = "low" | "high" | "block";
type Obs = { kind: Kind; lane: number; d: number; hit: boolean };
type Coin = { lane: number; d: number; taken: boolean };
type Part = { x: number; y: number; vx: number; vy: number; life: number; hue: number };

type State = {
  phase: "ready" | "run" | "over";
  lane: number;
  laneX: number;
  jumpH: number;
  jumpV: number;
  roll: number;
  dist: number;
  speed: number;
  nextRow: number;
  obs: Obs[];
  coins: Coin[];
  parts: Part[];
  lives: number;
  got: number;
  invuln: number;
  shake: number;
  t: number;
};

const sc = (d: number) => NEAR / (NEAR + Math.max(-140, d));
const yAt = (d: number) => HORIZON + (GROUND - HORIZON) * sc(d);
const xAt = (lane: number, d: number) => W / 2 + lane * LANE_W * sc(d);

function freshState(): State {
  return {
    phase: "ready",
    lane: 0,
    laneX: 0,
    jumpH: 0,
    jumpV: 0,
    roll: 0,
    dist: 0,
    speed: 430,
    nextRow: 700,
    obs: [],
    coins: [],
    parts: [],
    lives: 3,
    got: 0,
    invuln: 0,
    shake: 0,
    t: 0,
  };
}

function spawnRow(s: State) {
  const free = Math.floor(Math.random() * 3) - 1;
  const kinds: Kind[] = ["low", "high", "block"];
  for (const lane of [-1, 0, 1]) {
    if (lane === free) continue;
    if (s.dist < 900 && Math.random() < 0.45) continue;
    const kind = kinds[Math.floor(Math.random() * kinds.length)] ?? "block";
    s.obs.push({ kind, lane, d: Z_SPAWN, hit: false });
  }
  for (let i = 0; i < 5; i++) s.coins.push({ lane: free, d: Z_SPAWN + i * 90, taken: false });
}

/** Runner coins also feed the main game's shop wallet. */
function addToWallet(coins: number) {
  if (coins <= 0) return;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const current = Number(parsed.coins ?? 0) || 0;
    window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...parsed, coins: current + coins }));
  } catch {
    /* wallet update is best-effort */
  }
}

export default function Runner() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [lives, setLives] = useState(3);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);
  const st = useRef<State>(freshState());

  useEffect(() => {
    setBest(Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0);
  }, []);

  const start = useCallback(() => {
    const s = st.current;
    if (s.phase === "run") return;
    sfx.unlockAudio();
    sfx.fire();
    const keepBest = s.phase === "ready" ? 0 : 0;
    void keepBest;
    s.phase = "run";
    s.lives = 3;
    s.got = 0;
    s.dist = 0;
    s.speed = 430;
    s.nextRow = 700;
    s.obs = [];
    s.coins = [];
    s.parts = [];
    s.lane = 0;
    s.laneX = 0;
    s.jumpH = 0;
    s.jumpV = 0;
    s.roll = 0;
    s.invuln = 0;
    setLives(3);
    setCoins(0);
    setScore(0);
    setOver(false);
  }, []);

  const move = useCallback((dir: number) => {
    const s = st.current;
    if (s.phase !== "run") return;
    const next = Math.max(-1, Math.min(1, s.lane + dir));
    if (next !== s.lane) {
      s.lane = next;
      sfx.click();
    }
  }, []);

  const jump = useCallback(() => {
    const s = st.current;
    if (s.phase !== "run") return;
    if (s.jumpH <= 0.5) {
      s.jumpV = 520;
      s.roll = 0;
      sfx.bounce();
    }
  }, []);

  const roll = useCallback(() => {
    const s = st.current;
    if (s.phase !== "run") return;
    if (s.jumpH <= 0.5) {
      s.roll = 0.55;
      sfx.click();
    }
  }, []);

  const tap = useCallback(() => {
    const s = st.current;
    if (s.phase === "run") jump();
    else start();
  }, [jump, start]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") move(-1);
      else if (k === "arrowright" || k === "d") move(1);
      else if (k === "arrowup" || k === "w" || k === " ") jump();
      else if (k === "arrowdown" || k === "s") roll();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move, jump, roll]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const s = st.current;
      s.t += dt;

      if (s.phase === "run") {
        s.speed = Math.min(940, 430 + s.dist / 26);
        s.dist += s.speed * dt;
        s.laneX += (s.lane - s.laneX) * Math.min(1, dt * 13);
        if (s.roll > 0) s.roll -= dt;
        if (s.jumpH > 0 || s.jumpV > 0) {
          s.jumpH += s.jumpV * dt;
          s.jumpV -= 1500 * dt;
          if (s.jumpH < 0) {
            s.jumpH = 0;
            s.jumpV = 0;
          }
        }
        if (s.invuln > 0) s.invuln -= dt;
        if (s.shake > 0) s.shake -= dt * 40;

        if (s.dist >= s.nextRow) {
          spawnRow(s);
          s.nextRow = s.dist + Math.max(330, 620 - s.dist / 30);
        }

        for (const o of s.obs) {
          o.d -= s.speed * dt;
          if (!o.hit && o.d < 34 && o.d > -70 && Math.abs(s.laneX - o.lane) < 0.5) {
            const clearLow = s.jumpH > 44;
            const clearHigh = s.roll > 0 && s.jumpH < 24;
            const blocked = o.kind === "block" || (o.kind === "low" && !clearLow) || (o.kind === "high" && !clearHigh);
            if (blocked) {
              o.hit = true;
              if (s.invuln <= 0) {
                s.lives -= 1;
                s.invuln = 1.3;
                s.shake = 16;
                sfx.hit();
                setLives(s.lives);
                const px = xAt(s.laneX, 0);
                for (let k = 0; k < 26; k++) {
                  const a = Math.random() * Math.PI * 2;
                  const v = 90 + Math.random() * 320;
                  s.parts.push({ x: px, y: GROUND - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, hue: 8 });
                }
                if (s.lives <= 0) {
                  s.phase = "over";
                  sfx.lose();
                  const sc2 = Math.floor(s.dist / 12) + s.got * 5;
                  const b = Math.max(sc2, Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0);
                  window.localStorage.setItem(BEST_KEY, String(b));
                  setBest(b);
                  addToWallet(s.got);
                  setScore(sc2);
                  setOver(true);
                }
              }
            }
          }
        }
        s.obs = s.obs.filter((o) => o.d > -130);

        for (const c of s.coins) {
          c.d -= s.speed * dt;
          if (!c.taken && c.d < 40 && c.d > -50 && Math.abs(s.laneX - c.lane) < 0.5) {
            c.taken = true;
            s.got += 1;
            sfx.coin();
            setCoins(s.got);
            const px = xAt(c.lane, 0);
            for (let k = 0; k < 10; k++) {
              const a = Math.random() * Math.PI * 2;
              const v = 50 + Math.random() * 190;
              s.parts.push({ x: px, y: GROUND - 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, hue: 48 });
            }
          }
        }
        s.coins = s.coins.filter((c) => !c.taken && c.d > -130);
        setScore(Math.floor(s.dist / 12) + s.got * 5);
      }

      for (const p of s.parts) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 520 * dt;
        p.life -= dt;
      }
      s.parts = s.parts.filter((p) => p.life > 0);

      // ---------- draw ----------
      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);

      const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
      sky.addColorStop(0, "#0a0d14");
      sky.addColorStop(1, "#1b1140");
      ctx.fillStyle = sky;
      ctx.fillRect(-40, -40, W + 80, HORIZON + 100);
      ctx.fillStyle = "#0b0f17";
      ctx.fillRect(-40, HORIZON + 50, W + 80, H);

      const glow = ctx.createRadialGradient(W / 2, HORIZON, 8, W / 2, HORIZON, 260);
      glow.addColorStop(0, "rgba(124,58,237,0.55)");
      glow.addColorStop(1, "rgba(124,58,237,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, HORIZON - 160, W, 320);

      const halfNear = LANE_W * 1.5 + 70;
      const halfFar = halfNear * sc(Z_SPAWN);
      ctx.beginPath();
      ctx.moveTo(W / 2 - halfNear, GROUND + 60);
      ctx.lineTo(W / 2 + halfNear, GROUND + 60);
      ctx.lineTo(W / 2 + halfFar, HORIZON);
      ctx.lineTo(W / 2 - halfFar, HORIZON);
      ctx.closePath();
      const track = ctx.createLinearGradient(0, HORIZON, 0, GROUND + 60);
      track.addColorStop(0, "#141a26");
      track.addColorStop(1, "#1b2333");
      ctx.fillStyle = track;
      ctx.fill();

      // scrolling ties
      ctx.strokeStyle = "rgba(125,249,255,0.10)";
      for (let d = 620 - (s.dist % 120); d < Z_SPAWN; d += 120) {
        const y = yAt(d);
        const hw = halfNear * sc(d);
        ctx.lineWidth = Math.max(1, 4 * sc(d));
        ctx.beginPath();
        ctx.moveTo(W / 2 - hw, y);
        ctx.lineTo(W / 2 + hw, y);
        ctx.stroke();
      }
      // lane dividers
      for (const off of [-1.5, -0.5, 0.5, 1.5]) {
        ctx.strokeStyle = off === -1.5 || off === 1.5 ? "rgba(250,204,21,0.45)" : "rgba(125,249,255,0.30)";
        for (let d = 620 - (s.dist % 140); d < Z_SPAWN; d += 140) {
          const y1 = yAt(d);
          const y2 = yAt(d + 70);
          ctx.lineWidth = Math.max(1, 7 * sc(d));
          ctx.beginPath();
          ctx.moveTo(xAt(off, d), y1);
          ctx.lineTo(xAt(off, d + 70), y2);
          ctx.stroke();
        }
      }

      // obstacles back to front
      const sorted = [...s.obs].sort((a, b) => b.d - a.d);
      for (const o of sorted) {
        if (o.d > Z_SPAWN || o.d < -120) continue;
        const k = sc(o.d);
        const x = xAt(o.lane, o.d);
        const y = yAt(o.d);
        ctx.save();
        ctx.shadowBlur = 14 * k;
        if (o.kind === "block") {
          const bw = LANE_W * 0.86 * k;
          const bh = 165 * k;
          ctx.shadowColor = "#22d3ee";
          ctx.fillStyle = "#0e7490";
          ctx.fillRect(x - bw / 2, y - bh, bw, bh);
          ctx.fillStyle = "#155e75";
          ctx.fillRect(x - bw / 2, y - bh, bw, 16 * k);
          ctx.fillStyle = "rgba(165,243,252,0.85)";
          ctx.fillRect(x - bw * 0.36, y - bh * 0.82, bw * 0.72, bh * 0.2);
          ctx.strokeStyle = "#67e8f9";
          ctx.lineWidth = Math.max(1, 3 * k);
          ctx.strokeRect(x - bw / 2, y - bh, bw, bh);
        } else if (o.kind === "low") {
          const bw = LANE_W * 0.8 * k;
          const bh = 46 * k;
          ctx.shadowColor = "#facc15";
          ctx.fillStyle = "#facc15";
          ctx.fillRect(x - bw / 2, y - bh, bw, bh);
          ctx.fillStyle = "#1f2937";
          for (let i = 0; i < 4; i++) ctx.fillRect(x - bw / 2 + (i * bw) / 4 + 2 * k, y - bh, bw / 8, bh);
          ctx.strokeStyle = "#fde68a";
          ctx.lineWidth = Math.max(1, 2.5 * k);
          ctx.strokeRect(x - bw / 2, y - bh, bw, bh);
        } else {
          const bw = LANE_W * 0.9 * k;
          const bh = 44 * k;
          const top = y - 128 * k;
          ctx.shadowColor = "#a855f7";
          ctx.fillStyle = "#7c3aed";
          ctx.fillRect(x - bw / 2, top, bw, bh);
          ctx.strokeStyle = "#d8b4fe";
          ctx.lineWidth = Math.max(1, 2.5 * k);
          ctx.strokeRect(x - bw / 2, top, bw, bh);
          ctx.fillStyle = "#4c1d95";
          ctx.fillRect(x - bw / 2, top + bh, 7 * k, y - top - bh);
          ctx.fillRect(x + bw / 2 - 7 * k, top + bh, 7 * k, y - top - bh);
        }
        ctx.restore();
      }

      // coins
      for (const c of s.coins) {
        if (c.d > Z_SPAWN || c.d < -120) continue;
        const k = sc(c.d);
        const x = xAt(c.lane, c.d);
        const y = yAt(c.d) - (26 + Math.sin(s.t * 6 + c.d * 0.02) * 5) * k;
        ctx.save();
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 16 * k;
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(x, y, 11 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde68a";
        ctx.beginPath();
        ctx.arc(x, y, 5 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // player
      const show = s.invuln <= 0 || Math.floor(s.t * 14) % 2 === 0;
      if (show && s.phase !== "over") {
        const px = xAt(s.laneX, 0);
        const py = GROUND - s.jumpH;
        const crouch = s.roll > 0 ? 0.55 : 1;
        ctx.save();
        ctx.shadowColor = "#22d3ee";
        ctx.shadowBlur = 22;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath();
        ctx.ellipse(px, GROUND + 6, 26, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        const bh = 62 * crouch;
        ctx.fillStyle = "#22d3ee";
        ctx.fillRect(px - 13, py - bh, 26, bh);
        ctx.fillStyle = "#a855f7";
        ctx.fillRect(px - 13, py - bh + 12, 26, 12);
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(px, py - bh - 12, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#67e8f9";
        ctx.lineWidth = 6;
        const legs = Math.sin(s.t * 18) * (s.phase === "run" ? 12 : 4);
        ctx.beginPath();
        ctx.moveTo(px - 6, py);
        ctx.lineTo(px - 6 + legs, py + 16);
        ctx.moveTo(px + 6, py);
        ctx.lineTo(px + 6 - legs, py + 16);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of s.parts) {
        ctx.globalAlpha = Math.max(0, p.life / 0.7);
        ctx.fillStyle = `hsl(${p.hue} 100% 62%)`;
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      }
      ctx.globalAlpha = 1;

      if (s.phase === "ready") {
        ctx.fillStyle = "rgba(226,232,240,0.9)";
        ctx.font = "bold 30px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("Neon Dash", W / 2, H / 2 - 30);
        ctx.font = "bold 19px system-ui";
        ctx.fillStyle = "rgba(148,163,184,0.95)";
        ctx.fillText("Swipe or use the buttons · tap to start", W / 2, H / 2 + 8);
      }
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // swipe handling
  const drag = useRef<{ x: number; y: number; t: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) < 24) {
      tap();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1);
    else if (dy < 0) jump();
    else roll();
  };

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3">
        <Link to="/" className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm font-bold">
          <ArrowLeft className="h-4 w-4" /> Bounty
        </Link>
        <h1 className="text-base font-black tracking-tight text-neon sm:text-lg">Neon Dash</h1>
        <div className="flex items-center gap-3 text-sm font-bold">
          <span className="text-gold">{score}</span>
          <span className="inline-flex items-center gap-1 text-gold">{coins}</span>
          <span className="inline-flex items-center gap-1 text-danger">
            <Heart className="h-4 w-4" />
            {lives}
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full touch-none rounded-2xl border border-border"
          style={{ aspectRatio: `${W} / ${H}` }}
          onPointerDown={onDown}
          onPointerUp={onUp}
        />

        <div className="mt-3 grid grid-cols-4 gap-2">
          <NeonButton variant="ghost" onClick={() => move(-1)} className="justify-center">
            <ChevronLeft className="h-5 w-5" />
          </NeonButton>
          <NeonButton variant="ghost" onClick={jump} className="justify-center">
            <ChevronsUp className="h-5 w-5" />
          </NeonButton>
          <NeonButton variant="ghost" onClick={roll} className="justify-center">
            <ChevronsDown className="h-5 w-5" />
          </NeonButton>
          <NeonButton variant="ghost" onClick={() => move(1)} className="justify-center">
            <ChevronRight className="h-5 w-5" />
          </NeonButton>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Swipe left / right to switch lanes, up to jump barriers, down to slide under beams · Best: {best}
        </p>
      </div>

      <Modal open={over}>
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gold animate-pop">
            <Trophy className="h-7 w-7 text-neon-foreground" />
          </div>
          <h2 className="mt-3 text-2xl font-black">Run Over</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Score {score} · {coins} coins collected · Best {best}
          </p>
          <p className="mt-1 text-xs text-gold">+{coins} coins added to your shop wallet</p>
          <div className="mt-5 grid gap-2">
            <NeonButton onClick={start}>
              <Play className="h-4 w-4" /> Run Again
            </NeonButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
