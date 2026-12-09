import { ChevronDown } from "lucide-react";

/**
 * Plain words for the numbers, because "visits" and "taps" are easy to mix up. Open by default while a page is new
 * (few visits), tucked away once someone has seen it. A native <details>, so it needs no script and works by keyboard.
 */
export function Words({ open }: { open?: boolean }) {
  const rows: [string, string, string][] = [
    ["Page view (a visit)", "Every time someone opens your page.", "Opening it again a few seconds later is not counted again, and neither are robots or your own visits while you are logged in."],
    ["Tap", "Someone taps a card on your page.", "One visit can have several taps (a video, then WhatsApp), or none at all. If you also share a card's short link on its own, people who use it are counted as taps too."],
    ["Tap rate", "The share of people who tapped at least one card.", "Each person counts once a day, so tapping three cards is still one person."],
    ["People", "Different people, counted once a day. It is an estimate.", "The same person on two different days counts twice, because we do not follow anyone from day to day."],
  ];
  return (
    <details open={open} className="group rounded-[20px] border border-line bg-surface">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-semibold leading-5 marker:hidden [&::-webkit-details-marker]:hidden">
        Visits and taps: what is the difference?
        <ChevronDown size={16} className="ml-auto text-muted transition group-open:rotate-180" aria-hidden />
      </summary>
      <dl className="grid gap-x-8 gap-y-4 border-t border-line px-5 py-4 md:grid-cols-2">
        {rows.map(([term, short, more]) => (
          <div key={term}>
            <dt className="text-[13px] font-semibold leading-5">{term} <span className="font-normal text-muted">· {short}</span></dt>
            <dd className="mt-0.5 text-[13px] leading-5 text-muted">{more}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
