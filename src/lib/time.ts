import { format, isToday, isYesterday, differenceInMinutes, differenceInHours, isThisWeek } from "date-fns";
import { pt } from "date-fns/locale";

export function chatListTime(iso: string) {
  const d = new Date(iso);
  if (isToday(d)) return format(d, "HH:mm");
  if (isYesterday(d)) return "Ontem";
  if (isThisWeek(d)) return format(d, "EEE", { locale: pt });
  return format(d, "dd/MM/yy");
}

export function bubbleTime(iso: string) {
  return format(new Date(iso), "HH:mm");
}

export function dayLabel(iso: string) {
  const d = new Date(iso);
  if (isToday(d)) return "Hoje";
  if (isYesterday(d)) return "Ontem";
  return format(d, "d 'de' MMMM yyyy", { locale: pt });
}

export function relativeShort(iso: string) {
  const d = new Date(iso);
  const m = differenceInMinutes(new Date(), d);
  if (m < 1) return "Agora";
  if (m < 60) return `Há ${m} min`;
  const h = differenceInHours(new Date(), d);
  if (h < 24) return `Há ${h} h`;
  return format(d, "dd/MM HH:mm");
}

export function viewTime(iso: string) {
  const d = new Date(iso);
  if (isToday(d)) return `Hoje, ${format(d, "HH:mm")}`;
  if (isYesterday(d)) return `Ontem, ${format(d, "HH:mm")}`;
  return format(d, "dd/MM, HH:mm");
}

export function lastSeen(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isToday(d)) return `visto hoje às ${format(d, "HH:mm")}`;
  if (isYesterday(d)) return `visto ontem às ${format(d, "HH:mm")}`;
  return `visto em ${format(d, "dd/MM 'às' HH:mm")}`;
}
