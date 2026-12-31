"use client";

import Link from "@/components/ShopLink";
import { Great_Vibes } from "next/font/google";
import { useEffect, useId, useState } from "react";
import EventEffects from "@/components/EventEffects";
import ProductImage from "@/components/ProductImage";
import { ArrowRight, Close } from "@/components/icons";
import type { EventSettings } from "@/lib/events";

type Look = EventSettings["look"];

/** Handwritten greeting. Only downloaded when an event uses it. */
const script = Great_Vibes({ subsets: ["latin"], weight: "400", display: "swap", preload: false });

/** Lets sizes follow the card's width (1cqw = 1% of it), so a phone gets the same picture, smaller. */
const cqw = (n: number) => `${n}cqw`;
const mix = (color: string, amount: number, into: string) => `color-mix(in srgb, ${color} ${amount}%, ${into})`;

/** Time left, ticking every second. */
function Countdown({ endsAt, look }: { endsAt: string; look: Look }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const left = now === null ? null : Math.max(0, Math.floor((Date.parse(endsAt) - now) / 1000));
  const parts = [
    { label: "Days", value: left && Math.floor(left / 86400) },
    { label: "Hours", value: left && Math.floor(left / 3600) % 24 },
    { label: "Minutes", value: left && Math.floor(left / 60) % 60 },
    { label: "Seconds", value: left && left % 60 },
  ];
  const top = mix(look.background, 88, "white");
  const bottom = mix(look.background, 52, "black");
  return (
    <div className="flex flex-col items-center" style={{ gap: cqw(1.8) }}>
      <p style={{ fontSize: `max(12px, ${cqw(3)})` }}>Offer ends in</p>
      <div role="timer" aria-label="Time left" className="flex" style={{ gap: cqw(1.6) }}>
        {parts.map((p) => (
          <span key={p.label} className="flex flex-col items-center" style={{ gap: cqw(1.2) }}>
            <span
              className="relative flex items-center justify-center overflow-hidden border font-bold"
              style={{
                width: cqw(14.8),
                height: cqw(12.4),
                borderRadius: cqw(2),
                fontSize: cqw(7.6),
                color: look.accent,
                borderColor: mix(look.accent, 55, "transparent"),
                background: `linear-gradient(${top}, ${look.background} 50%, ${bottom} 50%, ${mix(look.background, 62, "black")})`,
              }}
            >
              {left !== null && (
                <span key={p.value} className="event-flip">
                  {String(p.value).padStart(2, "0")}
                </span>
              )}
              <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-black/60" />
            </span>
            <span className="opacity-85" style={{ fontSize: `max(10px, ${cqw(2.5)})` }}>
              {p.label}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Faint stars and sparks behind the card. */
function Pattern({ color }: { color: string }) {
  const id = useId();
  return (
    <svg aria-hidden className="absolute inset-0 h-full w-full opacity-[0.16]" fill="none" stroke={color}>
      <pattern id={id} width="72" height="72" patternUnits="userSpaceOnUse">
        <path d="M18 9l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" />
        <path d="M54 44v7m0 6v7m-10-10h7m6 0h7m-17-7l5 5m4 4l5 5m0-14l-5 5m-4 4l-5 5" />
        <path d="M54 11l2 5 5 .4-4 3.4 1.3 5-4.3-2.8-4.3 2.8 1.3-5-4-3.4 5-.4z" />
        <circle cx="18" cy="54" r="1.5" />
        <circle cx="36" cy="36" r="1.5" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} stroke="none" />
    </svg>
  );
}

/** A string of lights hanging along the card's top edge. */
function Lights({ color }: { color: string }) {
  const swags = [0, 1, 2, 3];
  return (
    <svg aria-hidden viewBox="0 0 440 40" className="absolute inset-x-0 top-0 w-full" fill="none">
      {swags.map((i) => (
        <path key={i} d={`M${i * 110} 5q55 27 110 0`} stroke={mix(color, 75, "black")} strokeWidth="1.3" />
      ))}
      {swags.flatMap((i) =>
        [25, 55, 85].map((x, j) => {
          const y = j === 1 ? 19 : 15;
          return (
            <g key={`${i}-${j}`} className="event-bulb" style={{ animationDelay: `-${((i * 3 + j) * 0.7) % 2.4}s` }}>
              <rect x={i * 110 + x - 2} y={y - 2} width="4" height="4" rx="1" fill={mix(color, 60, "black")} />
              <ellipse cx={i * 110 + x} cy={y + 7} rx="8" ry="9" fill={color} opacity="0.22" />
              <ellipse cx={i * 110 + x} cy={y + 7} rx="4" ry="5.2" fill={(i + j) % 2 ? mix(color, 35, "white") : color} />
            </g>
          );
        }),
      )}
    </svg>
  );
}

const Sparkle = ({ color }: { color: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className="shrink-0" style={{ width: cqw(4), height: cqw(4) }} fill={color}>
    <path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12z" />
  </svg>
);

/** Falling snow (styles in globals.css); hidden for visitors who ask for less motion. */
function Snow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 26 }, (_, i) => {
        const size = 3 + ((i * 7) % 5);
        return (
          <span
            key={i}
            className="event-snow"
            style={{ left: `${(i * 37) % 100}%`, animationDuration: `${7 + ((i * 5) % 7)}s`, animationDelay: `-${(i * 3) % 13}s` }}
          >
            <span style={{ width: size, height: size }} />
          </span>
        );
      })}
    </div>
  );
}

type WelcomeProps = { look: Look; endsAt: string; onClose?: () => void; titleId?: string };

/**
 * The welcome popup, in the middle of its container. Sized by that container and
 * not the window, so the admin preview is exact.
 */
export function WelcomeCard(props: WelcomeProps) {
  const { look } = props;
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden" style={{ containerType: "size" }}>
      {look.design === "upload" ? <UploadedCard {...props} /> : <BuiltCard {...props} />}
      {look.effect === "snow" && <Snow />}
      {look.effect === "confetti" && <EventEffects colors={[look.accent, look.color, "#E5484D", "#F4A6A0"]} />}
    </div>
  );
}

function CloseButton({ look, onClose }: { look: Look; onClose?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      tabIndex={onClose ? undefined : -1}
      aria-label="Close and go to the shop"
      className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-white transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      style={{ background: mix(look.background, 40, "black") }}
    >
      <Close size={18} />
    </button>
  );
}

function CardButton({ look, onClose }: { look: Look; onClose?: () => void }) {
  return (
    <Link
      href={look.href}
      onClick={onClose}
      tabIndex={onClose ? undefined : -1}
      className="group inline-flex items-center justify-center rounded-full font-bold uppercase transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-current"
      style={{
        minHeight: 44,
        gap: cqw(2.5),
        padding: `${cqw(2.8)} ${cqw(8)}`,
        fontSize: `max(13px, ${cqw(3.1)})`,
        letterSpacing: "0.14em",
        background: look.color,
        color: look.background,
        boxShadow: `0 0 0 ${cqw(0.7)} ${look.background}, 0 0 0 ${cqw(1.2)} ${look.accent}`,
      }}
    >
      {look.button}
      <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** The admin's own picture, whole and clickable, with an optional countdown and button under it. */
function UploadedCard({ look, endsAt, onClose, titleId }: WelcomeProps) {
  if (!look.card) return <p className="px-8 text-center text-sm text-white/80">Your card picture shows here.</p>;
  const { url, width, height } = look.card;
  const extras = look.countdown || look.cardButton;
  // Height of everything for each 1 of width, so the whole card always fits the screen.
  const tall = height / width + (look.countdown ? 0.32 : 0) + (look.cardButton ? 0.28 : 0);
  return (
    <div
      data-event-card
      className="relative max-h-[calc(100cqh-24px)] overflow-y-auto overflow-x-hidden"
      style={{
        width: `min(${width > height ? 680 : 480}px, 100cqw - 28px, (100cqh - 24px) / ${tall.toFixed(3)})`,
        containerType: "inline-size",
        color: look.color,
        background: extras ? look.background : undefined,
        fontFamily: "var(--font-plus-jakarta), system-ui, sans-serif",
      }}
    >
      <Link
        href={look.href}
        onClick={onClose}
        tabIndex={onClose ? undefined : -1}
        className="relative block w-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <ProductImage preset="banner" src={url} alt="" fill eager sizes="(min-width: 768px) 680px, 100vw" className="object-contain" />
        <span id={titleId} className="sr-only">
          {look.heading}
        </span>
      </Link>
      {extras && (
        <div className="flex flex-col items-center" style={{ gap: cqw(4), padding: `${cqw(3.5)} ${cqw(4)} ${cqw(5)}` }}>
          {look.countdown && <Countdown endsAt={endsAt} look={look} />}
          {look.cardButton && <CardButton look={look} onClose={onClose} />}
        </div>
      )}
      <CloseButton look={look} onClose={onClose} />
    </div>
  );
}

/** A festive card made from the admin's words and colours. */
function BuiltCard({ look, endsAt, onClose, titleId }: WelcomeProps) {
  const deep = mix(look.background, 66, "black");
  const gold = `linear-gradient(${mix(look.accent, 35, "white")}, ${look.accent} 55%, ${mix(look.accent, 78, "black")})`;
  const goldText = { backgroundImage: gold, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };
  const heading = look.heading || "Your heading";
  // Short lines get the full banner treatment; a longer sentence stays easy to read.
  const banner = look.text.length <= 44;

  return (
      <div
        data-event-card
        className="relative max-h-[calc(100cqh-24px)] overflow-y-auto overflow-x-hidden shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
        style={{
          borderRadius: 24, // inline: the shop's own cards are square
          width: "min(460px, 100cqw - 28px, max(290px, (100cqh - 24px) * 0.7))",
          containerType: "inline-size",
          color: look.color,
          background: `radial-gradient(circle at 50% 38%, ${mix(look.background, 90, "white")}, ${look.background} 45%, ${deep})`,
          fontFamily: "var(--font-plus-jakarta), system-ui, sans-serif",
        }}
      >
        {look.image && (
          <>
            <ProductImage preset="banner" src={look.image} alt="" fill eager sizes="460px" className="object-cover" />
            <span aria-hidden className="absolute inset-0" style={{ background: mix(look.background, 80, "transparent") }} />
          </>
        )}
        <Pattern color={look.accent} />
        {look.lights && <Lights color={look.accent} />}

        <div className="relative" style={{ padding: `${cqw(look.lights ? 15 : 13)} ${cqw(6.4)} ${cqw(5)}` }}>
          <div
            className="flex flex-col items-center text-center"
            style={{
              border: `max(1.5px, ${cqw(0.5)}) solid ${look.accent}`,
              borderRadius: cqw(1),
              padding: `${cqw(6.5)} ${cqw(4)} ${cqw(7)}`,
              gap: cqw(4),
              boxShadow: `inset 0 0 ${cqw(14)} ${mix(deep, 60, "transparent")}`,
            }}
          >
            {look.greeting && (
              <p className="flex items-center justify-center" style={{ gap: cqw(2.5) }}>
                <Sparkle color={look.accent} />
                <span
                  className={`${script.className} whitespace-nowrap`}
                  style={{ ...goldText, fontSize: cqw(Math.min(11, 134 / look.greeting.length)), lineHeight: 1.25, padding: "0 0.18em" }}
                >
                  {look.greeting}
                </span>
                <Sparkle color={look.accent} />
              </p>
            )}
            {look.big && (
              <p className="whitespace-nowrap font-extrabold leading-none" style={{ ...goldText, fontSize: cqw(Math.min(27, 104 / look.big.length)), letterSpacing: "-0.01em" }}>
                {look.big}
              </p>
            )}
            <h2
              id={titleId}
              className="text-balance font-bold uppercase leading-tight"
              style={{ fontSize: cqw(Math.max(5, Math.min(look.big ? 6.8 : 9.5, 104 / heading.length))), letterSpacing: "0.06em" }}
            >
              {heading}
            </h2>
            {look.text && (
              <div className="flex w-full items-center justify-center" style={{ gap: cqw(2.5), color: look.accent }}>
                {banner && <span aria-hidden className="h-px w-[6cqw] shrink-0 bg-current opacity-60" />}
                <p
                  className={`text-balance ${banner ? "font-semibold uppercase" : ""}`}
                  style={{ fontSize: `max(12px, ${cqw(banner ? 2.9 : 3.4)})`, letterSpacing: banner ? "0.1em" : undefined, lineHeight: 1.55, maxWidth: cqw(banner ? 56 : 68) }}
                >
                  {look.text}
                </p>
                {banner && <span aria-hidden className="h-px w-[6cqw] shrink-0 bg-current opacity-60" />}
              </div>
            )}
            {look.countdown && <Countdown endsAt={endsAt} look={look} />}
            <span style={{ marginTop: cqw(1.5) }}>
              <CardButton look={look} onClose={onClose} />
            </span>
          </div>
          <p className="text-center uppercase opacity-80" style={{ marginTop: cqw(4), fontSize: `max(10px, ${cqw(2.3)})`, letterSpacing: "0.14em" }}>
            Rule · For a limited time
          </p>
        </div>

        <CloseButton look={look} onClose={onClose} />
      </div>
  );
}

/** The small corner popup's contents. */
export function PopupCard({ look, text, onClose }: { look: Look; text: string; onClose?: () => void }) {
  const photo = look.design === "upload" ? look.card?.url : look.image;
  return (
    <div className="relative flex items-stretch overflow-hidden rounded-2xl shadow-[0_18px_40px_-16px_rgba(0,0,0,0.5)]" style={{ background: look.background, color: look.color, border: `1.5px solid ${look.accent}` }}>
      {photo && (
        <div className="relative w-24 shrink-0">
          <ProductImage preset="thumb" src={photo} alt="" fill sizes="96px" className="object-cover" />
        </div>
      )}
      <div className="min-w-0 flex-1 py-4 pl-4 pr-12">
        <p className="font-display text-base font-bold leading-snug">{look.heading || "Your heading"}</p>
        {text && <p className="mt-1 text-sm leading-snug opacity-90">{text}</p>}
        <Link
          href={look.href}
          onClick={onClose}
          tabIndex={onClose ? undefined : -1}
          className="mt-2.5 inline-block text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          {look.button}
        </Link>
      </div>
      <button
        type="button"
        onClick={onClose}
        tabIndex={onClose ? undefined : -1}
        aria-label="Close offer"
        className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-current"
      >
        <Close size={16} />
      </button>
    </div>
  );
}
