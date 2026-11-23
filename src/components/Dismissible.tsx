"use client";

import { useState, type ReactNode } from "react";
import { X } from "lucide-react";

/** Puts a close button on a notice. Closing hides it until the screen is opened again. */
export function Dismissible({ children }: { children: ReactNode }) {
  const [shut, setShut] = useState(false);
  if (shut) return null;
  return (
    <div className="relative">
      {children}
      <button type="button" onClick={() => setShut(true)} aria-label="Close message"
        className="hit absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg text-[#7A5A00] opacity-70 hover:bg-black/5 hover:opacity-100"><X size={16} /></button>
    </div>
  );
}
