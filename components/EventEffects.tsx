"use client";

import { useEffect, useRef } from "react";

/** A short party, then it fades so the offer is easy to read (and phones rest). */
const DURATION_MS = 8000;
const FADE_MS = 2500;

/**
 * Falling confetti with small fireworks, drawn over its container. Skipped for
 * visitors who ask their device for less motion.
 */
export default function EventEffects({ colors }: { colors: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const palette = colors.join();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const paint = palette.split(",");
    const pick = () => paint[Math.floor(Math.random() * paint.length)];

    let w = 0;
    let h = 0;
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);

    const pieces = Array.from({ length: Math.round(Math.min(110, Math.max(45, w / 12))) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 1.3 - h * 0.6,
      vy: 0.9 + Math.random() * 1.6,
      sway: Math.random() * Math.PI * 2,
      w: 3 + Math.random() * 3,
      h: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.12,
      flip: Math.random() * Math.PI * 2,
      color: pick(),
    }));
    const bursts: { x: number; y: number; at: number; color: string; reach: number }[] = [];

    const start = performance.now();
    let last = start;
    let nextBurst = start + 300;
    let frame = 0;
    const draw = (now: number) => {
      const step = Math.min(3, (now - last) / 16.67); // same speed on every screen
      last = now;
      const left = DURATION_MS - (now - start);
      const visible = Math.min(1, Math.max(0, left / FADE_MS));
      ctx.clearRect(0, 0, w, h);

      for (const p of pieces) {
        p.y += p.vy * step;
        p.sway += 0.02 * step;
        p.x += Math.sin(p.sway) * 0.5 * step;
        p.rot += p.vr * step;
        p.flip += 0.06 * step;
        if (p.y > h + 12) {
          p.y = -12;
          p.x = Math.random() * w;
        }
        ctx.save();
        ctx.globalAlpha = visible;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.flip)));
        ctx.restore();
      }

      if (now >= nextBurst && left > 2000) {
        // Kept to the sides, so they don't cover the words.
        const side = Math.random() < 0.5 ? 0.04 + Math.random() * 0.22 : 0.74 + Math.random() * 0.22;
        bursts.push({ x: side * w, y: (0.08 + Math.random() * 0.4) * h, at: now, color: pick(), reach: 28 + Math.random() * 34 });
        nextBurst = now + 900 + Math.random() * 900;
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        const t = (now - b.at) / 1300;
        if (t >= 1) {
          bursts.splice(i, 1);
          continue;
        }
        const out = 1 - (1 - t) ** 3;
        ctx.globalAlpha = (1 - t) * visible;
        ctx.fillStyle = b.color;
        for (const [ring, dots] of [[1, 22], [0.62, 14]] as const) {
          for (let d = 0; d < dots; d++) {
            const a = (d / dots) * Math.PI * 2 + ring;
            ctx.beginPath();
            ctx.arc(b.x + Math.cos(a) * b.reach * ring * out, b.y + Math.sin(a) * b.reach * ring * out + 14 * t * t, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
      if (left > 0) frame = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, w, h);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", size);
    };
  }, [palette]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
