import { fmtNumber } from "@/lib/utils";

export function BarChart({ data, height = 150 }: { data: { label: string; count: number }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const step = Math.ceil(data.length / 8);
  return (
    <div className="flex items-end gap-1.5" style={{ height: height + 22 }}>
      {data.map((d, i) => (
        <div key={i} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${d.label}: ${d.count}`}>
          <div
            className={`w-full rounded-md ${i === data.length - 1 ? "bg-accent" : "bg-subtle group-hover:bg-line"}`}
            style={{ height: Math.max(4, Math.round((d.count / max) * height)) }}
          />
          <span className="h-3 text-[10px] leading-3 text-muted">{i % step === 0 ? d.label : ""}</span>
        </div>
      ))}
    </div>
  );
}

export function Breakdown({ rows, total }: { rows: [string, number][]; total: number }) {
  if (!rows.length) return <p className="text-sm text-muted">Nothing yet.</p>;
  return (
    <ul className="space-y-3.5">
      {rows.map(([label, n]) => (
        <li key={label}>
          <div className="mb-1.5 flex text-[13px]"><span className="font-medium">{label}</span><span className="ml-auto font-semibold">{total ? Math.round((n / total) * 100) : 0}%<span className="ml-1.5 font-normal text-muted">{fmtNumber(n)}</span></span></div>
          <div className="h-1.5 rounded-full bg-subtle"><div className="h-full rounded-full bg-accent" style={{ width: `${total ? Math.max(2, (n / total) * 100) : 0}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
