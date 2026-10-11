import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Heart, Play, Trophy } from "lucide-react";
import { NeonButton, Modal } from "./ui";
import { sfx } from "@/game/audio";

const W = 800;
const H = 600;
const PW = 110;
const PH = 14;
const BR = 8;
const COLS = 10;
const ROWS = 6;
const BEST_KEY = "one-bullet-bounty-breakout-best";

type Brick = { x: number; y: number; w: number; h: number; hp: number; hue: number };
type State = {
  px: number;
  bx: number;
  by: number;
  vx: number;
  vy: number;
  stuck: boolean;
  bricks: Brick[];
  parts: { x: number; y: number; vx: number; vy: number; life: number; hue: number }[];
};

function makeBricks(wave: number): Brick[] {
  const bricks: Brick[] = [];
  const bw = (W - 80) / COLS;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if ((wave % 2 === 0 && (r + c) % 3 === 0) || (wave > 2 && r === 0 && c % 2)) continue;
      bricks.push({
        x: 40 + c * bw + 3,
        y: 60 + r * 28,
        w: bw - 6,
        h: 22,
        hp: r < Math.min(3, wave) ? 2 : 1,
        hue: 180 + r * 25,
      });
    }
  }
  return bricks;
}

export default function Breakout() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const waveRef = useRef(1);
  const st = useRef<State>({
    px: W / 2,
    bx: W / 2,
    by: H - 60,
    vx: 0,
    vy: 0,
    stuck: true,
    bricks: makeBricks(1),
    parts: [],
  });

  useEffect(() => {
    setBest(Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0);
  }, []);

  const launch = useCallback(() => {
    const s = st.current;
    if (!s.stuck || over) return;
    sfx.unlockAudio();
    sfx.fire();
    const sp = 420 + waveRef.current * 40;
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
    s.vx = Math.cos(a) * sp;
    s.vy = Math.sin(a) * sp;
    s.stuck = false;
  }, [over]);

  const restart = () => {
    sfx.click();
    scoreRef.current = 0;
    livesRef.current = 3;
    waveRef.current = 1;
    setScore(0);
    setLives(3);
    setWave(1);
    st.current.bricks = makeBricks(1);
    st.current.stuck = true;
    setOver(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;
      const s = st.current;
      const sub = 4;
      for (let i = 0; i < sub && !s.stuck; i++) {
        const h = dt / sub;
        s.bx += s.vx * h;
        s.by += s.vy * h;
        if (s.bx < BR) { s.bx = BR; s.vx = Math.abs(s.vx); sfx.bounce(); }
        if (s.bx > W - BR) { s.bx = W - BR; s.vx = -Math.abs(s.vx); sfx.bounce(); }
        if (s.by < BR) { s.by = BR; s.vy = Math.abs(s.vy); sfx.bounce(); }
        // paddle
        const py = H - 40;
        if (s.vy > 0 && s.by + BR >= py && s.by + BR <= py + PH + 8 && Math.abs(s.bx - s.px) < PW / 2 + BR) {
          const off = (s.bx - s.px) / (PW / 2);
          const sp = Math.hypot(s.vx, s.vy) * 1.01;
          const a = -Math.PI / 2 + off * 1.05;
          s.vx = Math.cos(a) * sp;
          s.vy = Math.sin(a) * sp;
          s.by = py - BR;
          sfx.bounce();
        }
        // bricks
        for (const b of s.bricks) {
          if (b.hp <= 0) continue;
          const nx = Math.max(b.x, Math.min(s.bx, b.x + b.w));
          const ny = Math.max(b.y, Math.min(s.by, b.y + b.h));
          if (Math.hypot(s.bx - nx, s.by - ny) < BR) {
            const overX = Math.min(s.bx + BR - b.x, b.x + b.w - (s.bx - BR));
            const overY = Math.min(s.by + BR - b.y, b.y + b.h - (s.by - BR));
            if (overX < overY) s.vx = -s.vx; else s.vy = -s.vy;
            b.hp -= 1;
            if (b.hp <= 0) {
              for (let k = 0; k < 14; k++) {
                const a = Math.random() * Math.PI * 2;
                const v = 60 + Math.random() * 200;
                s.parts.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, hue: b.hue });
              }
              sfx.hit();
              scoreRef.current += 10 * waveRef.current;
            } else {
              sfx.bounce();
              scoreRef.current += 2;
            }
            setScore(scoreRef.current);
            break;
          }
        }
        if (s.by > H + 20) {
          livesRef.current -= 1;
          setLives(livesRef.current);
          s.stuck = true;
          if (livesRef.current <= 0) {
            sfx.lose();
            setOver(true);
            const b = Math.max(scoreRef.current, Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0);
            window.localStorage.setItem(BEST_KEY, String(b));
            setBest(b);
          }
        }
      }
      if (s.bricks.every((b) => b.hp <= 0)) {
        sfx.win();
        waveRef.current += 1;
        setWave(waveRef.current);
        s.bricks = makeBricks(waveRef.current);
        s.stuck = true;
      }
      if (s.stuck) {
        s.bx = s.px;
        s.by = H - 40 - BR - 1;
      }
      for (const p of s.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; }
      s.parts = s.parts.filter((p) => p.life > 0);

      // draw
      ctx.fillStyle = "#12161f";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(125,249,255,0.06)";
      for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (const b of s.bricks) {
        if (b.hp <= 0) continue;
        ctx.save();
        ctx.shadowColor = `hsl(${b.hue} 100% 60%)`;
        ctx.shadowBlur = 10;
        ctx.fillStyle = `hsl(${b.hue} 90% ${b.hp > 1 ? 45 : 60}%)`;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        if (b.hp > 1) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4); }
        ctx.restore();
      }
      ctx.save();
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(s.px - PW / 2, H - 40, PW, PH);
      ctx.fillStyle = "#facc15";
      ctx.shadowColor = "#facc15";
      ctx.beginPath();
      ctx.arc(s.bx, s.by, BR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      for (const p of s.parts) {
        ctx.globalAlpha = Math.max(0, p.life / 0.6);
        ctx.fillStyle = `hsl(${p.hue} 100% 60%)`;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
      if (s.stuck && livesRef.current > 0) {
        ctx.fillStyle = "rgba(226,232,240,0.85)";
        ctx.font = "bold 22px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(`Wave ${waveRef.current} — tap to launch`, W / 2, H / 2 + 80);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const move = (clientX: number) => {
    const c = canvasRef.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    st.current.px = Math.max(PW / 2, Math.min(W - PW / 2, x));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") st.current.px = Math.max(PW / 2, st.current.px - 40);
      if (e.key === "ArrowRight") st.current.px = Math.min(W - PW / 2, st.current.px + 40);
      if (e.key === " ") launch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [launch]);

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3">
        <Link to="/" className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm font-bold">
          <ArrowLeft className="h-4 w-4" /> Bounty
        </Link>
        <h1 className="text-base font-black tracking-tight text-neon sm:text-lg">Neon Breakout</h1>
        <div className="flex items-center gap-3 text-sm font-bold">
          <span className="text-gold">{score}</span>
          <span className="inline-flex items-center gap-1 text-danger"><Heart className="h-4 w-4" />{lives}</span>
          <span className="hidden text-muted-foreground sm:inline">W{wave}</span>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full touch-none rounded-2xl border border-border"
          onPointerMove={(e) => move(e.clientX)}
          onPointerDown={(e) => { move(e.clientX); launch(); }}
        />
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Move to steer the paddle · tap or Space to launch · Best: {best}
        </p>
      </div>
      <Modal open={over}>
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gold animate-pop">
            <Trophy className="h-7 w-7 text-neon-foreground" />
          </div>
          <h2 className="mt-3 text-2xl font-black">Game Over</h2>
          <p className="mt-1 text-sm text-muted-foreground">Score {score} · Best {best} · Wave {wave}</p>
          <div className="mt-5 grid gap-2">
            <NeonButton onClick={restart}><Play className="h-4 w-4" /> Play Again</NeonButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
