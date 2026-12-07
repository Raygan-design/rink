"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Undo and redo for the page editor and the invoice editor.
 *
 * Every change records how to take itself back (`undo`) and how to do itself
 * again (`redo`). Both go through the editor's normal save path, so an undo is
 * saved like any other edit. Changes to the same thing within a moment of each
 * other (typing a word, dragging a colour) share a `key` and count as one step.
 */
export interface HistoryEntry {
  /** said in the little message after undoing, e.g. "card style" */
  label: string;
  undo: () => void;
  redo: () => void;
  /** entries with the same key, close together, merge into one step */
  key?: string;
}

type Stored = HistoryEntry & { at: number };

const MERGE_MS = 1200;
const LIMIT = 80;

export function useHistory() {
  const past = useRef<Stored[]>([]);
  const future = useRef<Stored[]>([]);
  // while an undo or redo runs, the changes it makes aren't recorded again
  const replaying = useRef(false);
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);

  const record = useCallback((e: HistoryEntry) => {
    if (replaying.current) return;
    const last = past.current[past.current.length - 1];
    const now = Date.now();
    if (e.key && last && last.key === e.key && now - last.at < MERGE_MS) {
      // same thing again: keep the first "undo", take the newest "redo"
      last.redo = e.redo;
      last.at = now;
    } else {
      past.current.push({ ...e, at: now });
      if (past.current.length > LIMIT) past.current.shift();
    }
    future.current = [];
    refresh();
  }, []);

  const run = (fn: () => void) => {
    replaying.current = true;
    try { fn(); } finally { replaying.current = false; }
  };

  const undo = useCallback((): string | null => {
    const e = past.current.pop();
    if (!e) return null;
    run(e.undo);
    future.current.push({ ...e, at: 0 });
    refresh();
    return e.label;
  }, []);

  const redo = useCallback((): string | null => {
    const e = future.current.pop();
    if (!e) return null;
    run(e.redo);
    past.current.push({ ...e, at: 0 });
    refresh();
    return e.label;
  }, []);

  return {
    record, undo, redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    /** true while an undo or redo is being applied */
    replaying,
  };
}

/**
 * ⌘Z / Ctrl+Z undo, ⇧⌘Z / Ctrl+Shift+Z / Ctrl+Y redo, anywhere in the editor.
 * Left alone while a dialog that handles its own keys is open.
 */
export function useUndoKeys(undo: () => void, redo: () => void, enabled = true) {
  const fns = useRef({ undo, redo });
  fns.current = { undo, redo };
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      // typing in a box: the browser undoes the typing, not the page
      if (t?.closest("[data-native-undo], [role=dialog], input, textarea, select, [contenteditable]")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); fns.current.undo(); }
      else if ((k === "z" && e.shiftKey) || (k === "y" && e.ctrlKey && !e.metaKey)) { e.preventDefault(); fns.current.redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
