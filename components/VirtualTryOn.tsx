"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import type { TryOn } from "@/types";
import { Close } from "@/components/icons";
import { TRY_ON_KINDS, TRY_ON_LIMITS, tryOnTransform, type BodyPoint } from "@/lib/try-on";

// Pinned to the installed package version so the WASM matches the JS.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

/** 0–1: how much of each new frame's body position to use (lower = smoother, laggier). */
const SMOOTHING = 0.55;

type Phase = "camera" | "tracking" | "live" | "error";

const CAMERA_ERRORS: Record<string, string> = {
  NotAllowedError: "Camera access was blocked. Allow the camera for this site in your browser settings, then try again.",
  NotFoundError: "We couldn't find a camera on this device.",
  NotReadableError: "Your camera is being used by another app. Close it and try again.",
};

/** One shared tracker per page visit — the model is ~6 MB, so load it once. */
let landmarkerPromise: Promise<PoseLandmarker> | null = null;
function loadLandmarker() {
  landmarkerPromise ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const create = (delegate: "GPU" | "CPU") =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: "VIDEO",
        numPoses: 1,
      });
    return create("GPU").catch(() => create("CPU"));
  })().catch((e) => {
    landmarkerPromise = null; // let a later attempt retry
    throw e;
  });
  return landmarkerPromise;
}

function Slider({
  label,
  value,
  limits,
  onChange,
}: {
  label: string;
  value: number;
  limits: { min: number; max: number; step: number };
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-[11px] text-white/80">
      <span className="flex justify-between">
        {label}
        <span className="tabular-nums">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        {...limits}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="accent-white"
      />
    </label>
  );
}

/**
 * Full-screen webcam mirror that draws the product on the shopper in real
 * time. Video never leaves the device: body tracking runs in the browser.
 * With `onTune`, also shows fit sliders (used by the admin to set up a product).
 */
export default function VirtualTryOn({
  tryOn,
  productName,
  onClose,
  onTune,
}: {
  tryOn: TryOn;
  productName: string;
  onClose: () => void;
  onTune?: (next: TryOn) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The render loop reads the latest settings without restarting the camera.
  const tryOnRef = useRef(tryOn);
  useEffect(() => {
    tryOnRef.current = tryOn;
  });
  const [garment, setGarment] = useState<HTMLImageElement | null>(null);
  const [phase, setPhase] = useState<Phase>("camera");
  const [error, setError] = useState("");
  const [bodyInView, setBodyInView] = useState(true);
  const [canSnap, setCanSnap] = useState(true);

  // Escape closes; the page behind doesn't scroll.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  // Product image (CORS so "Take photo" can export the canvas).
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setGarment(img);
    img.onerror = () => {
      setError("We couldn't load this product's try-on image.");
      setPhase("error");
    };
    img.src = tryOn.image;
    return () => {
      img.onload = img.onerror = null;
    };
  }, [tryOn.image]);

  // Camera + tracking + draw loop.
  useEffect(() => {
    if (!garment) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let frame = 0;
    let smoothed: BodyPoint[] | null = null;
    let lastVideoTime = -1;
    let lastInView = true;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Your browser can't open the camera here. Try Chrome or Safari, on a secure (https) page.");
        setPhase("error");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (e) {
        if (stopped) return;
        setError(CAMERA_ERRORS[(e as DOMException).name] ?? "We couldn't start your camera.");
        setPhase("error");
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());

      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play().catch(() => {});

      setPhase("tracking");
      let landmarker: PoseLandmarker;
      try {
        landmarker = await loadLandmarker();
      } catch {
        if (stopped) return;
        setError("Body tracking couldn't load. Check your connection and try again.");
        setPhase("error");
        return;
      }
      if (stopped) return;
      setPhase("live");

      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d")!;

      const draw = () => {
        if (stopped) return;
        frame = requestAnimationFrame(draw);
        const W = video.videoWidth;
        const H = video.videoHeight;
        if (!W || video.currentTime === lastVideoTime) return;
        lastVideoTime = video.currentTime;
        if (canvas.width !== W) canvas.width = W;
        if (canvas.height !== H) canvas.height = H;

        // Mirrored camera image, like a mirror.
        ctx.setTransform(-1, 0, 0, 1, W, 0);
        ctx.drawImage(video, 0, 0, W, H);

        const pose = landmarker.detectForVideo(video, performance.now()).landmarks[0];
        let transform = null;
        if (pose) {
          const points = pose.map((p) => ({ x: (1 - p.x) * W, y: p.y * H, visibility: p.visibility }));
          smoothed = smoothed
            ? points.map((p, i) => ({
                x: smoothed![i].x + (p.x - smoothed![i].x) * SMOOTHING,
                y: smoothed![i].y + (p.y - smoothed![i].y) * SMOOTHING,
                visibility: p.visibility,
              }))
            : points;
          transform = tryOnTransform(smoothed, tryOnRef.current, garment.naturalWidth, garment.naturalHeight);
        } else {
          smoothed = null;
        }
        if (transform) {
          ctx.setTransform(...transform);
          ctx.drawImage(garment, 0, 0);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        const inView = transform !== null;
        if (inView !== lastInView) setBodyInView((lastInView = inView));
      };
      draw();
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [garment]);

  const takePhoto = () => {
    try {
      canvasRef.current!.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `karmalu-try-on-${productName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }, "image/png");
    } catch {
      setCanSnap(false); // image host without CORS — the canvas can't be exported
    }
  };

  const kind = TRY_ON_KINDS[tryOn.kind];
  const tune = (patch: Partial<TryOn>) => onTune?.({ ...tryOn, ...patch });

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Try on ${productName}`} className="fixed inset-0 z-[90] flex flex-col bg-[#0d0d0d] text-white">
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.25em] text-white/50">Live try-on</p>
          <p className="truncate font-display text-lg">{productName}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close try-on"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Close size={18} />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        {/* Kept rendered (not display:none) so every browser keeps decoding frames. */}
        <video ref={videoRef} playsInline muted aria-hidden className="pointer-events-none absolute h-px w-px opacity-0" />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-contain" />

        {phase !== "live" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
            {phase === "error" ? (
              <>
                <p className="max-w-sm text-sm leading-6 text-white/80">{error}</p>
                <button type="button" onClick={onClose} className="rounded-full bg-white px-5 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-black">
                  Close
                </button>
              </>
            ) : (
              <>
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-hidden />
                <p className="text-sm text-white/70">
                  {phase === "camera" ? "Allow camera access to start…" : "Getting body tracking ready…"}
                </p>
              </>
            )}
          </div>
        )}

        {phase === "live" && !bodyInView && (
          <p className="absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-black/60 px-4 py-2 text-xs backdrop-blur" role="status">
            {kind.hint}
          </p>
        )}

        {onTune && phase === "live" && (
          <div className="absolute bottom-4 left-4 flex w-64 flex-col gap-3 rounded-2xl bg-black/60 p-4 backdrop-blur">
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/60">Adjust the fit</p>
            <Slider label="Width" value={tryOn.width} limits={TRY_ON_LIMITS.width} onChange={(width) => tune({ width })} />
            <Slider label="Position" value={tryOn.anchor} limits={TRY_ON_LIMITS.anchor} onChange={(anchor) => tune({ anchor })} />
            {tryOn.kind !== "head" && (
              <Slider label="Length" value={tryOn.length} limits={TRY_ON_LIMITS.length} onChange={(length) => tune({ length })} />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <p className="text-[11px] text-white/50">Your camera stays on this device — nothing is uploaded or recorded.</p>
        {phase === "live" && canSnap && !onTune && (
          <button
            type="button"
            onClick={takePhoto}
            className="rounded-full bg-white px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-black transition hover:bg-white/85"
          >
            Take photo
          </button>
        )}
        {onTune && (
          <button type="button" onClick={onClose} className="rounded-full bg-white px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-black">
            Done
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
