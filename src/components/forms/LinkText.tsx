"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pencil, Unlink } from "lucide-react";
import { cleanAddress, pieces, plainText } from "@/lib/rich-link";
import { cx } from "@/lib/utils";

/** The text inside the box, as saved text: words with a link become `[words](address)`. */
function read(el: HTMLElement): string {
  let out = "";
  const walk = (n: Node) => {
    n.childNodes.forEach((c) => {
      if (c.nodeType === Node.TEXT_NODE) out += (c.textContent ?? "").replace(/ /g, " ");
      else if (c instanceof HTMLAnchorElement) {
        const label = (c.textContent ?? "").replace(/[\]\n]/g, " ");
        const href = c.getAttribute("href") ?? "";
        out += label && href ? `[${label}](${href})` : label;
      } else if (c instanceof HTMLBRElement) out += "\n";
      else { if (out && !out.endsWith("\n")) out += "\n"; walk(c); }
    });
  };
  walk(el);
  return out;
}

function anchor(text: string, href: string) {
  const a = document.createElement("a");
  a.href = href; a.textContent = text;
  return a;
}

function fill(el: HTMLElement, value: string) {
  el.replaceChildren(...pieces(value).map((p) => (p.href ? anchor(p.text, p.href) : document.createTextNode(p.text))));
}

/**
 * A text box where links work like they do in Google Forms: select some words and paste a web address and the words
 * become the link; click a link to see where it goes, change it or remove it. Ctrl/Cmd + K does the same for people who know it.
 * Saved as plain text (see rich-link). `maxLength` counts the words people read, not the addresses.
 */
export function LinkText({ value, onChange, maxLength, placeholder, className, "aria-label": label }: {
  value: string; onChange: (v: string) => void; maxLength: number; placeholder?: string; className?: string; "aria-label"?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [pop, setPop] = useState<{ a: HTMLAnchorElement; x: number; y: number; edit: boolean } | null>(null);
  const [draft, setDraft] = useState("");
  const [bad, setBad] = useState(false);

  useLayoutEffect(() => { if (box.current && read(box.current) !== value) fill(box.current, value); }, [value]);
  const emit = () => { const el = box.current; if (!el) return; const v = read(el); if (!v.trim()) el.replaceChildren(); onChange(v); };

  const openFor = (a: HTMLAnchorElement, edit = false) => {
    const w = wrap.current!.getBoundingClientRect(), r = a.getBoundingClientRect();
    setDraft(a.getAttribute("href") ?? ""); setBad(false);
    setPop({ a, x: Math.max(0, Math.min(r.left - w.left, w.width - 320)), y: r.bottom - w.top + 6, edit });
  };
  // close when clicking elsewhere
  useEffect(() => {
    if (!pop) return;
    const away = (e: Event) => { if (!(e.target as Element).closest("[data-link-pop]") && !(e.target as Element).closest("a")) setPop(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [pop]);

  const makeLink = (href: string) => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed || !box.current?.contains(sel.anchorNode)) return null;
    const range = sel.getRangeAt(0);
    const words = sel.toString().replace(/[\]\n]/g, " ");
    const a = anchor(words, href);
    range.deleteContents(); range.insertNode(a);
    sel.removeAllRanges();
    const after = document.createRange(); after.setStartAfter(a); after.collapse(true); sel.addRange(after);
    box.current.normalize();
    emit();
    return a;
  };

  return (
    <div ref={wrap} className="relative">
      <div ref={box} contentEditable role="textbox" aria-multiline aria-label={label} data-placeholder={placeholder} spellCheck suppressContentEditableWarning
        className={cx("whitespace-pre-wrap break-words outline-none empty:before:pointer-events-none empty:before:text-[#666C77] empty:before:content-[attr(data-placeholder)] [&_a]:cursor-pointer [&_a]:font-medium [&_a]:text-accent-ink [&_a]:underline [&_a]:underline-offset-2", className)}
        onInput={emit}
        onBeforeInput={(e) => { const t = (e.nativeEvent as InputEvent).inputType; if (t.startsWith("insert") && t !== "insertFromPaste" && plainText(read(box.current!)).length >= maxLength && window.getSelection()?.isCollapsed) e.preventDefault(); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); document.execCommand("insertText", false, "\n"); }
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            const a = makeLink("https://");
            if (a) { a.removeAttribute("href"); a.setAttribute("href", "https://"); openFor(a, true); }
          }
          if (e.key === "Escape") setPop(null);
        }}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain").replace(/\r/g, "");
          const sel = window.getSelection();
          const address = /^\s*(https?:\/\/\S+)\s*$/i.exec(text);
          // words selected + a web address pasted = those words become the link
          if (address && sel && !sel.isCollapsed) { const href = cleanAddress(address[1]); if (href && makeLink(href)) return; }
          const room = maxLength - plainText(read(box.current!)).length + (sel && !sel.isCollapsed ? sel.toString().length : 0);
          if (room > 0) document.execCommand("insertText", false, text.slice(0, room));
        }}
        onClick={(e) => { const a = (e.target as Element).closest("a"); if (a && box.current?.contains(a)) { e.preventDefault(); openFor(a as HTMLAnchorElement); } else setPop(null); }}
      />
      {pop && (
        <div data-link-pop className="absolute z-20 flex w-[min(320px,100%)] items-center gap-1.5 rounded-xl border border-line bg-surface py-2 pl-4 pr-2 shadow-[0_6px_20px_rgba(0,0,0,0.14)]" style={{ left: pop.x, top: pop.y }}>
          {pop.edit ? (
            <form className="flex min-w-0 flex-1 flex-col gap-1" onSubmit={(e) => {
              e.preventDefault();
              const href = cleanAddress(draft);
              if (!href) { setBad(true); return; }
              pop.a.setAttribute("href", href); emit(); setPop(null);
            }}>
              <div className="flex items-center gap-2">
                <input autoFocus value={draft} onChange={(e) => { setDraft(e.target.value); setBad(false); }} aria-label="Web address" placeholder="Paste a web address" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setPop(null); } }}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[#D5D7DA] bg-surface px-3 text-[13px] focus:border-ink" />
                <button type="submit" className="hit h-9 rounded-lg bg-ink px-3 text-[13px] font-semibold text-white">Save</button>
              </div>
              {bad && <p role="alert" className="text-xs font-medium text-danger">That doesn’t look like a web address, like https://example.com</p>}
            </form>
          ) : (
            <>
              <a href={pop.a.getAttribute("href") ?? "#"} target="_blank" rel="noopener noreferrer nofollow ugc" className="min-w-0 flex-1 truncate text-[13px] font-semibold text-accent-ink hover:underline">{pop.a.getAttribute("href")}</a>
              <button type="button" aria-label="Change the web address" title="Change the web address" onClick={() => openFor(pop.a, true)} className="hit grid h-9 w-9 shrink-0 place-items-center rounded-[10px] hover:bg-app"><Pencil size={17} /></button>
              <button type="button" aria-label="Remove the link" title="Remove the link" onClick={() => { pop.a.replaceWith(document.createTextNode(pop.a.textContent ?? "")); box.current?.normalize(); emit(); setPop(null); }} className="hit grid h-9 w-9 shrink-0 place-items-center rounded-[10px] hover:bg-app"><Unlink size={17} /></button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
