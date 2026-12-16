import type { ComponentProps } from "react";
import { makeIconComponent } from "@/components/smartrotom/behavior/makeIconComponent";
import {
  Search,
  Plus,
  Phone,
  Video,
  X,
  Send,
  Paperclip,
  Smile,
  Mic,
  Image,
  File,
  Pin,
  MapPin,
  MoreVertical,
  ChevronDown,
  ChevronLeft,
  ArrowLeft,
  Check,
  CheckCheck,
  BellOff,
  Bell,
  Sparkles,
  ClockIcon,
  Reply,
  Forward,
  Copy,
  Trash2,
  Star,
  Users,
  Info,
  Download,
  Play,
  Settings,
  Sticker,
  Bot,
  Zap,
  Heart,
  Archive,
  Lock,
  SquarePen,
  MessageCircle,
  Inbox,
  Volume2,
  Eye,
  Camera,
  Box,
  MicOff,
  VideoOff,
  VolumeX,
  UserPlus,
  Maximize2,
  Minimize2,
  Server,
  Sword,
  Trophy,
  Newspaper,
  Gamepad2,
  PhoneOutgoing,
  PhoneIncoming,
  Grip,
  type IconGlyph,
} from "@boffmedia/ui";

/**
 * The ChatApp design's own 24x24 stroke glyphs (SVG path data from the approved canvas).
 * Sized and stroked by the `.ic` class in chatapp.css, so they carry no size or colour of their own.
 */
const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM20 20l-3.9-3.9",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  send: "M4.5 11.5L20 4l-6.5 16-2.8-6.2-6.2-2.3zM10.7 13.8L20 4",
  smile: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8M9 9.5v.8M15 9.5v.8",
  phone: "M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A16 16 0 0 1 3 6a3 3 0 0 1 3-3z",
  more: "M5 11a1 1 0 1 0 0 2a1 1 0 0 0 0-2zM12 11a1 1 0 1 0 0 2a1 1 0 0 0 0-2zM19 11a1 1 0 1 0 0 2a1 1 0 0 0 0-2z",
  back: "M19 12H5M11 6l-6 6 6 6",
  next: "M5 12h14M13 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  up: "M6 15l6-6 6 6",
  check: "M5 12.5l4.5 4.5L19 7.5",
  checks: "M2 12.5l4.5 4.5L15 8M11 15.5l1.5 1.5L22 7.5",
  clock: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 7v5l3 2",
  pin: "M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 14v7",
  belloff: "M6 16v-5a6 6 0 0 1 9-5.2M18 11v5l2 2H8M10 21h4M4 4l16 16",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2zM10 21h4",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M8 8.5a1 1 0 1 0 2 0a1 1 0 0 0-2 0z",
  mappin: "M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10zM12 9a2 2 0 1 0 0 4a2 2 0 0 0 0-4z",
  note: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4",
  play: "M8 5l11 7-11 7z",
  reply: "M10 8l-5 4 5 4M5 12h9a5 5 0 0 1 5 5v1",
  copy: "M9 9h11v11H9zM5 15V4h11",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  edit: "M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3",
  users: "M9 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM3 20c0-3 2.5-5 6-5s6 2 6 5M16 5.2a3 3 0 0 1 0 5.6M17.5 15.3c2 .6 3.5 2.2 3.5 4.7",
  user: "M12 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
  panel: "M4 5h16v14H4zM14.5 5v14",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  megaphone: "M4 10v4h3l8 4V6l-8 4H4zM18 9a4 4 0 0 1 0 6M7 14l1 5h3",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9",
  calendar: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4",
  coin: "M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM9 8.5l3 4 3-4M12 12.5v4.5M9.5 14h5",
  pokeball: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3 12h6M15 12h6M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z",
  flag: "M6 21V4M6 5h11l-2 4 2 4H6",
  block: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8",
  shield: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z",
  logout: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  link: "M10 6H6v12h12v-4M14 4h6v6M20 4l-9 9",
  wifioff: "M4 4l16 16M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.6M19 13a10 10 0 0 0-5-3M12 20v.01",
  refresh: "M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4",
  compass: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM15 9l-1.5 4.5L9 15l1.5-4.5L15 9z",
  userplus: "M10 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM3 21c0-4 3-6 7-6 1.5 0 2.8.3 4 .8M18 14v6M15 17h6",
  sticker: "M5 4h14v10l-6 6H5zM19 14h-6v6",
  warning: "M12 4l9 16H3l9-16zM12 10v5M12 17.5v.5",
  message: "M4 5h16v11H10l-5 4v-4H4z",
  scan: "M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4M8 12h8",
} as const;

const glyph = (d: string): IconGlyph =>
  function PathGlyph({ className, style, size, fill, stroke, strokeWidth }) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill={fill ?? "none"}
        stroke={stroke ?? "currentColor"}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        style={style}
        aria-hidden="true"
        focusable="false"
      >
        <path d={d} />
      </svg>
    );
  };

const DESIGN = Object.fromEntries(Object.entries(PATHS).map(([k, d]) => [k, glyph(d)])) as Record<keyof typeof PATHS, IconGlyph>;

/** Lucide-react placeholders standing in for the hand-drawn path map this replaced (still used by the old screens). */
const LEGACY = {
  search: Search,
  plus: Plus,
  phone: Phone,
  video: Video,
  x: X,
  send: Send,
  paperclip: Paperclip,
  smile: Smile,
  mic: Mic,
  image: Image,
  file: File,
  pin: Pin,
  mappin: MapPin,
  more: MoreVertical,
  chevdown: ChevronDown,
  chevleft: ChevronLeft,
  arrowleft: ArrowLeft,
  check: Check,
  checks: CheckCheck,
  belloff: BellOff,
  bell: Bell,
  sparkles: Sparkles,
  clock: ClockIcon,
  reply: Reply,
  forward: Forward,
  copy: Copy,
  trash: Trash2,
  star: Star,
  users: Users,
  info: Info,
  download: Download,
  play: Play,
  settings: Settings,
  sticker: Sticker,
  bot: Bot,
  zap: Zap,
  heart: Heart,
  archive: Archive,
  lock: Lock,
  edit: SquarePen,
  message: MessageCircle,
  inbox: Inbox,
  volume: Volume2,
  eye: Eye,
  camera: Camera,
  cube: Box,
  micoff: MicOff,
  videooff: VideoOff,
  volumex: VolumeX,
  userplus: UserPlus,
  maximize: Maximize2,
  minimize: Minimize2,
  server: Server,
  sword: Sword,
  trophy: Trophy,
  newspaper: Newspaper,
  gamepad: Gamepad2,
  callup: PhoneOutgoing,
  calldown: PhoneIncoming,
  grip: Grip,
} as const satisfies Record<string, IconGlyph>;

/** The design glyphs win over a legacy glyph of the same name. */
const MAP = { ...LEGACY, ...DESIGN };

export type IconName = keyof typeof MAP;

export const Icon = makeIconComponent(MAP, { size: 20, strokeWidth: 1.75, fill: "none" });

/**
 * The redesigned screens' icon: sized and stroked by `.ic` in chatapp.css (`s` = 16 px, `xs` = 13 px),
 * so it emits no size attribute. `<Ic name="send" />`, `<Ic name="x" className="s" />`.
 */
export const Ic = makeIconComponent(MAP, { sizeless: true, className: (c) => (c ? `ic ${c}` : "ic") });

export type IconProps = ComponentProps<typeof Icon>;
