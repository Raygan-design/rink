import { BarChart3, CalendarRange, ClipboardList, Download, EyeOff, FileText, HandCoins, Image as ImageIcon, KeyRound, MessageCircle, Palette, QrCode, Sparkles, Timer, Users, type LucideIcon } from "lucide-react";
import type { LockIcon } from "@/lib/plan-copy";

const ICONS: Record<LockIcon, LucideIcon> = {
  invoices: FileText, forms: ClipboardList, clients: Users, insights: BarChart3, download: Download, smart: Sparkles, design: Palette,
  countdown: Timer, whatsapp: MessageCircle, tip: HandCoins, qr: QrCode, footer: EyeOff, password: KeyRound, photo: ImageIcon, range: CalendarRange,
};

/** The small icon that says what kind of feature a lock is about (16 to 20px, ink or muted). */
export function PlanIcon({ name, size = 18, className }: { name: LockIcon; size?: number; className?: string }) {
  const I = ICONS[name];
  return <I size={size} strokeWidth={1.9} aria-hidden className={className} />;
}
