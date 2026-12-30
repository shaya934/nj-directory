import {
  Briefcase, Calculator, CalendarCheck, Camera, Car, GraduationCap, Hammer, House, Inbox, KeyRound, Landmark, Megaphone, MessagesSquare,
  Monitor, PhoneCall, PhoneMissed, Reply, Scale, Scissors, Shield, ShoppingBag, Smile, Sparkles, Stethoscope, Store, Trees, Truck, Utensils,
  Wrench, Zap, type LucideIcon,
} from 'lucide-react'

export const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, hammer: Hammer, wrench: Wrench, zap: Zap, home: House, key: KeyRound, scale: Scale, calculator: Calculator,
  stethoscope: Stethoscope, smile: Smile, shield: Shield, car: Car, scissors: Scissors, sparkles: Sparkles, trees: Trees, bag: ShoppingBag,
  megaphone: Megaphone, monitor: Monitor, briefcase: Briefcase, graduation: GraduationCap, truck: Truck, camera: Camera, landmark: Landmark,
  store: Store, phone: PhoneCall, missed: PhoneMissed, calendar: CalendarCheck, reply: Reply, chat: MessagesSquare, inbox: Inbox,
}
export const CATEGORY_ICONS = Object.keys(ICONS).slice(0, 24)

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const I = ICONS[name] ?? Store
  return <I size={size} strokeWidth={1.75} aria-hidden />
}
