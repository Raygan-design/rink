import { CalendarDays, ClipboardList, List, Mail, ShoppingCart, Star } from "lucide-react";

/** The picture for a template: the tile on a form's row and the buttons that start one (Figma G1, G4, G5). */
export const TEMPLATE_ICON: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>> = {
  contact: Mail, waitlist: List, order: ShoppingCart, booking: CalendarDays, feedback: Star, blank: ClipboardList,
};
export const templateIcon = (key: string) => TEMPLATE_ICON[key] ?? ClipboardList;
