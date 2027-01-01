import {
  BadgeCheck,
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cookie,
  Copy,
  Ellipsis,
  Eye,
  Flag,
  Globe,
  Heart,
  House,
  Image,
  Languages,
  Laptop,
  MapPin,
  MessageCircle,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Search,
  Send,
  Share,
  Shield,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Smartphone,
  Star,
  Sun,
  Tag,
  Trash2,
  Truck,
  User,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";

// Figma icon names (01 Foundations → Icons) mapped to Lucide, which matches the
// spec: 24px line icons, stroke 1.75. To switch to exported Figma SVGs, change only this map.
const icons = {
  search: Search,
  heart: Heart,
  home: House,
  chat: MessageCircle,
  plus: Plus,
  user: User,
  pin: MapPin,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "chevron-down": ChevronDown,
  sliders: SlidersHorizontal,
  bell: Bell,
  globe: Globe,
  share: Share,
  camera: Camera,
  send: Send,
  shield: Shield,
  truck: Truck,
  x: X,
  more: Ellipsis,
  image: Image,
  translate: Languages,
  tag: Tag,
  clock: Clock,
  bag: ShoppingBag,
  "shield-check": ShieldCheck,
  verified: BadgeCheck,
  star: Star,
  "shield-filled": Shield,
  pencil: Pencil,
  copy: Copy,
  trash: Trash2,
  check: Check,
  eye: Eye,
  flag: Flag,
  // Not in Figma: Settings → Logged-in devices.
  laptop: Laptop,
  phone: Smartphone,
  // Not in Figma: cookie notice.
  cookie: Cookie,
  // Not in Figma: full-screen photo viewer.
  "zoom-in": ZoomIn,
  "zoom-out": ZoomOut,
  // Not in Figma: theme (Settings → Appearance, desktop nav toggle).
  sun: Sun,
  moon: Moon,
  monitor: Monitor,
  // Not in Figma: AI listing assistant on the sell form.
  sparkles: Sparkles,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

type IconProps = {
  name: IconName;
  size?: number;
  /** Fill the shape with the current colour (star rating, liked heart, shield-filled). */
  filled?: boolean;
  className?: string;
  /** Give a label when the icon is the only content of a button/link; otherwise it's hidden from screen readers. */
  label?: string;
};

export function Icon({ name, size = 24, filled, className, label }: IconProps) {
  const Component = icons[name];
  return (
    <Component
      size={size}
      strokeWidth={1.75}
      fill={filled || name === "shield-filled" ? "currentColor" : "none"}
      className={cn("shrink-0", className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}
