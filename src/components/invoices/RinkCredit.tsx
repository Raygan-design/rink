import { LogoMark } from "@/components/LogoMark";

/**
 * The small "Made with Rink" mark at the foot of an invoice. It is a real link to rinkbio.com, so it works for a client who
 * opens the invoice and stays clickable in the saved PDF. Paid plans can switch it off (Look step).
 */
export function RinkCredit() {
  return (
    <a href="https://rinkbio.com" target="_blank" rel="noopener" className="mx-auto mt-1 flex w-fit items-center gap-1.5 py-1 text-[10px] font-medium text-muted hover:text-ink">
      <LogoMark size={14} tile /> Made with Rink
    </a>
  );
}
