import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "@/lib/utils";

const KINDS = {
  primary: "bg-ink text-white hover:bg-ink/90",
  accent: "bg-accent text-white hover:brightness-95",
  ghost: "border border-line bg-surface text-ink hover:bg-subtle",
  danger: "bg-danger text-white hover:brightness-95",
} as const;

export type ButtonKind = keyof typeof KINDS;

export function buttonClass(kind: ButtonKind = "primary", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:opacity-50",
    KINDS[kind],
    extra,
  );
}

export function Button({ kind = "primary", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: ButtonKind }) {
  return <button {...rest} className={buttonClass(kind, className)} />;
}

export function LinkButton({ href, kind = "primary", className, children }: { href: string; kind?: ButtonKind; className?: string; children: ReactNode }) {
  return <Link href={href} className={buttonClass(kind, className)}>{children}</Link>;
}

const input = "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm placeholder:text-muted/70 focus:border-ink";

export function Field({
  label, name, hint, className, ...rest
}: { label: string; name: string; hint?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      <input name={name} {...rest} className={input} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function TextArea({ label, name, hint, ...rest }: { label: string; name: string; hint?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      <textarea name={name} {...rest} className={cx(input, "min-h-20 resize-y")} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Select({ label, name, children, ...rest }: { label: string; name: string; children: ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      <select name={name} {...rest} className={input}>{children}</select>
    </label>
  );
}

export function Card({ title, sub, action, children, className }: { title?: string; sub?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-[20px] border border-line bg-surface p-5 md:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center gap-2">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {sub && <span className="text-xs text-muted">{sub}</span>}
          <span className="ml-auto">{action}</span>
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, delta }: { label: string; value: string; delta?: string }) {
  return (
    <div className="rounded-[20px] border border-line bg-surface p-5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <div className="mt-2 flex items-center gap-2.5">
        <span className="font-display text-3xl font-bold leading-none">{value}</span>
        {delta && <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok">{delta}</span>}
      </div>
    </div>
  );
}

export function Chip({ children, tone = "accent" }: { children: ReactNode; tone?: "accent" | "ok" | "muted" }) {
  const t = { accent: "bg-accent-soft text-accent", ok: "bg-ok-soft text-ok", muted: "bg-subtle text-ink" }[tone];
  return <span className={cx("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold", t)}>{children}</span>;
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-3xl font-bold md:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 text-sm text-muted">{sub}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Empty({ icon, title, body }: { icon?: ReactNode; title: string; body?: string }) {
  return (
    <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      {icon && <div className="text-muted/60">{icon}</div>}
      <p className="text-sm font-semibold">{title}</p>
      {body && <p className="max-w-xs text-xs text-muted">{body}</p>}
    </div>
  );
}
