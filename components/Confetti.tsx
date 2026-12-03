"use client";

import { useEffect, useRef } from "react";

type Piece = {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number; rot: number; vr: number; flip: number; color: string;
};

/**
 * A short confetti burst from both bottom corners, drawn on a canvas over the
 * page (no library, nothing loaded from outside). Skipped for visitors who ask
 * their device for less motion.
 */
export default function Confetti({ colors, duration = 4200 }: { colors: string[]; duration?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const perSide = Math.round(Math.min(110, Math.max(50, w / 9)));
    const pieces: Piece[] = [];
    for (const side of [0, 1]) {
      for (let i = 0; i < perSide; i++) {
        const speed = 9 + Math.random() * 9;
        const angle = (side === 0 ? -1 : 1) * (0.18 + Math.random() * 0.42); // lean towards the middle
        pieces.push({
          x: side === 0 ? -10 : w + 10,
          y: h + 10,
          vx: (side === 0 ? 1 : -1) * speed * Math.cos(Math.PI / 2 - Math.abs(angle)) * (0.6 + Math.random() * 0.8),
          vy: -speed * (h / 900 + 0.55) * (0.75 + Math.random() * 0.5),
          w: 6 + Math.random() * 6,
          h: 9 + Math.random() * 8,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.3,
          flip: Math.random() * Math.PI * 2,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    }

    const start = performance.now();
    let last = start;
    let frame = 0;
    const draw = (now: number) => {
      const step = Math.min(3, (now - last) / 16.67); // frame-rate independent
      last = now;
      const elapsed = now - start;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalAlpha = elapsed > duration - 900 ? Math.max(0, (duration - elapsed) / 900) : 1;
      for (const p of pieces) {
        p.vy += 0.32 * step; // gravity
        p.vx *= Math.pow(0.985, step); // air
        p.vy *= Math.pow(0.99, step);
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.rot += p.vr * step;
        p.flip += 0.12 * step;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.flip)));
        ctx.restore();
      }
      if (elapsed < duration) frame = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", size);
    };
  }, [colors, duration]);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}
