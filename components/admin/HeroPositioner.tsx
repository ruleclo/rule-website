"use client";

import Image from "next/image";
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { heroObjectPosition, toFocus, type HeroFocus } from "@/lib/home-hero";
import { cloudinarySource } from "@/lib/image";

export type HeroFrame = {
  label: string;
  /** Width ÷ height of the photo area on that kind of screen. */
  ratio: number;
  /** Width of the preview box (Tailwind classes). */
  className: string;
  /** `sizes` for the preview image. */
  sizes: string;
  /** Zoom the site holds the photo at, if any (the Originals hero rests at 1×). */
  zoom?: number;
  /** Stand-ins for the text and buttons drawn over the photo on the site, sized in cqw. */
  overlay?: ReactNode;
};

type Loaded = { src: string; w: number; h: number };

/**
 * Previews of a hero photo cropped the way each screen shows it. Dragging the
 * photo (or arrow keys, Shift for bigger steps) moves which part stays in view;
 * all previews share one position, exactly like the live site.
 */
export default function HeroPositioner({
  image,
  focus,
  onChange,
  frames,
  disabled = false,
}: {
  image: string;
  focus: HeroFocus;
  onChange: (focus: HeroFocus) => void;
  frames: HeroFrame[];
  disabled?: boolean;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // Size of the photo now showing; null while a newly chosen photo loads.
  const natural = loaded?.src === image ? loaded : null;

  return (
    <div className="flex flex-wrap items-end gap-4">
      {frames.map((frame) => (
        <Frame
          key={frame.label}
          frame={frame}
          image={image}
          focus={focus}
          natural={natural}
          onLoaded={setLoaded}
          onChange={onChange}
          disabled={disabled}
        />
      ))}
    </div>
  );
}

function Frame({
  frame,
  image,
  focus,
  natural,
  onLoaded,
  onChange,
  disabled,
}: {
  frame: HeroFrame;
  image: string;
  focus: HeroFocus;
  natural: Loaded | null;
  onLoaded: (loaded: Loaded) => void;
  onChange: (focus: HeroFocus) => void;
  disabled: boolean;
}) {
  const descriptionId = useId();
  const drag = useRef<{ id: number; x: number; y: number; start: HeroFocus; ox: number; oy: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const zoom = frame.zoom ?? 1;
  const canMove = !disabled && natural !== null;

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || !natural || e.button !== 0) return;
    // How far the cropped photo overhangs the box on each axis, in on-screen px.
    const { width, height } = e.currentTarget.getBoundingClientRect();
    const scale = Math.max(width / natural.w, height / natural.h);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: focus,
      ox: (natural.w * scale - width) * zoom,
      oy: (natural.h * scale - height) * zoom,
    };
    setDragging(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // Dragging the photo right reveals more of its left side, so x goes down.
    onChange({
      x: d.ox > 1 ? toFocus(d.start.x - ((e.clientX - d.x) / d.ox) * 100) : d.start.x,
      y: d.oy > 1 ? toFocus(d.start.y - ((e.clientY - d.y) / d.oy) * 100) : d.start.y,
    });
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const step = e.shiftKey ? 10 : 2;
    // Arrow keys move the photo the same way a drag in that direction would.
    const next: Record<string, HeroFocus> = {
      ArrowLeft: { x: focus.x + step, y: focus.y },
      ArrowRight: { x: focus.x - step, y: focus.y },
      ArrowUp: { x: focus.x, y: focus.y + step },
      ArrowDown: { x: focus.x, y: focus.y - step },
    };
    const move = next[e.key];
    if (!move) return;
    e.preventDefault();
    onChange({ x: toFocus(move.x), y: toFocus(move.y) });
  };

  // Which way this screen crops the photo, so which way dragging moves it.
  const imageRatio = natural ? natural.w / natural.h : null;
  const hint =
    imageRatio === null
      ? ""
      : Math.abs(imageRatio - frame.ratio) < 0.01
        ? "Fits exactly"
        : imageRatio > frame.ratio
          ? "Drag sideways"
          : "Drag up or down";

  return (
    <figure className={frame.className}>
      <div
        role="application"
        tabIndex={disabled ? -1 : 0}
        aria-label={`${frame.label} preview. Drag the photo, or use the arrow keys, to move it.`}
        aria-describedby={descriptionId}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        style={{ aspectRatio: String(frame.ratio), containerType: "inline-size" }}
        className={`relative w-full touch-none select-none overflow-hidden rounded-xl bg-black/[0.06] outline-none ring-1 ring-black/10 focus-visible:ring-2 focus-visible:ring-[#3d3d3d] ${
          canMove ? (dragging ? "cursor-grabbing" : "cursor-grab") : ""
        }`}
      >
        <div className="absolute inset-0" style={zoom !== 1 ? { transform: `scale(${zoom})` } : undefined}>
          <Image
            src={cloudinarySource(image)}
            alt=""
            fill
            draggable={false}
            sizes={frame.sizes}
            unoptimized={image.startsWith("/")}
            style={{ objectPosition: heroObjectPosition(focus) }}
            className="pointer-events-none object-cover"
            onLoad={(e) => onLoaded({ src: image, w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          />
        </div>
        {frame.overlay}
        <span id={descriptionId} className="sr-only">
          Photo position {Math.round(focus.x)}% across, {Math.round(focus.y)}% down.
        </span>
      </div>
      <figcaption className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-black/55">
        <span className="font-medium text-black/60">{frame.label}</span>
        <span>{hint}</span>
      </figcaption>
    </figure>
  );
}
