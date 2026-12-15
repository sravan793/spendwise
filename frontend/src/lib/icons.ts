import {
  Briefcase, Bus, CircleEllipsis, Dumbbell, Film, Gift, GraduationCap, HeartPulse, Home, Laptop,
  Plane, PiggyBank, Receipt, ShoppingBag, ShoppingBasket, Smartphone, Tag, TrendingUp, Utensils,
  Wallet, Coffee, Car, Gamepad2, Shirt, Baby, PawPrint, Wifi, Fuel, Music, BookOpen,
  type LucideIcon,
} from 'lucide-react';

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  tag: Tag,
  utensils: Utensils,
  'shopping-basket': ShoppingBasket,
  bus: Bus,
  home: Home,
  receipt: Receipt,
  'shopping-bag': ShoppingBag,
  film: Film,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  'circle-ellipsis': CircleEllipsis,
  briefcase: Briefcase,
  laptop: Laptop,
  'trending-up': TrendingUp,
  gift: Gift,
  wallet: Wallet,
  dumbbell: Dumbbell,
  plane: Plane,
  'piggy-bank': PiggyBank,
  smartphone: Smartphone,
  coffee: Coffee,
  car: Car,
  'gamepad-2': Gamepad2,
  shirt: Shirt,
  baby: Baby,
  'paw-print': PawPrint,
  wifi: Wifi,
  fuel: Fuel,
  music: Music,
  'book-open': BookOpen,
};

export function categoryIcon(name: string): LucideIcon {
  return CATEGORY_ICONS[name] ?? Tag;
}

export const CATEGORY_COLORS = [
  '#8b5cf6', '#6366f1', '#3b82f6', '#06b6d4', '#14b8a6', '#22c55e', '#84cc16',
  '#eab308', '#f97316', '#ef4444', '#f43f5e', '#ec4899', '#a855f7', '#71717a',
];
