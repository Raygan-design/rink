"use client";

import { useRef, useState, type ReactNode } from "react";
import { useCrop } from "@/components/PhotoCrop";
import { useFormDraft } from "@/components/forms/FormDraft";

/** Cuts a picture to 1200 wide and turns it into a small JPEG, so it can live with the form. */
async function shrink(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  const img = await new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = URL.createObjectURL(file); });
  if (!img) return null;
  const w = 1200, h = 400;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const scale = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, (w - img.width * scale) / 2, (h - img.height * scale) / 2, img.width * scale, img.height * scale);
  for (const q of [0.8, 0.65, 0.5, 0.35]) {
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 390_000) return url;
  }
  return null;
}

/**
 * Change or remove the picture over a form. Used on the Questions tab (the picture sits over the name)
 * and on the Design tab, so both always show the same picture: it lives in the form's draft.
 * Render `ui` once in the component; call `choose()` to pick a new picture and `remove()` to take it off.
 */
export function useFormCover(): { ui: ReactNode; choose: () => void; remove: () => void; message: string } {
  const { draft, change } = useFormDraft();
  const [cropDialog, crop] = useCrop();
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<typeof draft.look>) => change("look", { ...draft.look, ...p });
  const ui = (
    <>
      {cropDialog}
      <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={async (e) => {
        const picked = e.target.files?.[0]; e.target.value = "";
        if (!picked) return;
        // choose which part of the wide picture is used (drag and zoom, or turn it), as a 3 : 1 strip
        const f = await crop(picked, { shape: "banner", title: "Choose the part for the cover", max: 1200 });
        if (!f) return;
        const url = await shrink(f);
        if (url) { set({ cover: true, coverImage: url }); setMessage(""); } else setMessage("That picture could not be used. Try a JPG or PNG.");
      }} />
    </>
  );
  return { ui, choose: () => file.current?.click(), remove: () => { set({ cover: false, coverImage: undefined }); setMessage(""); }, message };
}
