import Image from "next/image";
import { cloudinarySource } from "@/lib/image";

/** Square preview for a photo or video in the admin. */
export default function MediaThumb({
  url,
  type,
  className = "",
  sizes = "160px",
  objectPosition,
}: {
  url: string;
  type: "image" | "video";
  className?: string;
  sizes?: string;
  /** Which part of the photo to show when it's cropped (CSS object-position). */
  objectPosition?: string;
}) {
  return (
    <span className={`relative block overflow-hidden bg-black/[0.05] ${className}`}>
      {type === "video" ? (
        <>
          <video src={url} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white">
            Video
          </span>
        </>
      ) : (
        <Image
          src={cloudinarySource(url)}
          alt=""
          fill
          sizes={sizes}
          style={objectPosition ? { objectPosition } : undefined}
          className="object-cover"
          unoptimized={url.startsWith("/")}
        />
      )}
    </span>
  );
}
