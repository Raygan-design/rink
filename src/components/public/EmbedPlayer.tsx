"use client";

import { useState } from "react";
import type { Embed } from "@/lib/embeds";

/**
 * A video or music player on a visitor's page. Nothing from YouTube, Spotify and
 * the like is loaded until the visitor taps Play: until then it is a picture
 * (or a plain card with the title) with a Play button.
 */
export function EmbedPlayer({ embed, title, poster, radius, music }: { embed: Embed; title: string; poster: string | null; radius: number; music?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const tall = embed.ratio === "9/16";
  const style = { borderRadius: radius, aspectRatio: embed.ratio, height: embed.ratio ? undefined : embed.height, maxHeight: tall ? 520 : undefined };
  if (playing) {
    return (
      <iframe
        src={embed.src} title={title || "Player"} allowFullScreen
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        className="w-full overflow-hidden border-0 bg-black/5" style={style}
      />
    );
  }
  const label = `Play ${title || (music ? "music" : "video")}`;
  return (
    <button type="button" onClick={() => setPlaying(true)} aria-label={label}
      className="relative grid w-full place-items-center overflow-hidden bg-ink text-white" style={style}>
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {!poster && title && <span dir="auto" className="absolute inset-x-4 top-4 break-words text-left text-sm font-semibold leading-snug">{title}</span>}
      <span aria-hidden className="relative grid h-12 w-12 place-items-center rounded-full bg-black/60 pl-0.5 text-lg">▶</span>
    </button>
  );
}
