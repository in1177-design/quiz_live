// The app's one icon set (Lucide line icons), reached only through <Icon name>.
// To change the whole look of the icons, change this file. No emoji as icons.
// RTL: "next" is chevronLeft / arrowLeft (it points the way Hebrew reads).
import {
  MapPin, Camera, CircleHelp, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  TriangleAlert, Check, CircleCheck, X, CircleX, Timer, Lock, Smartphone, Save, Settings, Image,
  RefreshCw, RefreshCcw, Undo2, Trash2, FileText, Square, Play, Pause, Download, Upload, Eye, EyeOff,
  Trophy, Vote, Users, User, Presentation, Lightbulb, Laugh, Star, Plus, Minus, Pencil,
  CircleChevronUp, CircleChevronDown, SquareChevronRight, SquareChevronLeft, Share2, Link, Copy,
  QrCode, BookOpen, ChevronUp, ChevronDown, Ellipsis, ImagePlus, Type, MoveHorizontal, SquareDashed, Box, Shapes, Info, House, Menu, Search, Palette, ExternalLink, Shuffle,
  Calendar, Globe, ShieldCheck, LayoutGrid, Award, ListOrdered, ChartNoAxesColumn, GalleryHorizontal,
} from 'lucide-react';

export const ICONS = {
  // Stage types
  riddle: MapPin, photo: Camera, question: CircleHelp, slide: GalleryHorizontal,
  // Arrows
  chevronLeft: ChevronLeft, chevronRight: ChevronRight, arrowUp: ArrowUp, arrowDown: ArrowDown,
  arrowLeft: ArrowLeft, arrowRight: ArrowRight,
  chevronUp: ChevronUp, chevronDown: ChevronDown,
  chevronUpCircle: CircleChevronUp, chevronDownCircle: CircleChevronDown,
  leftSquare: SquareChevronLeft, rightSquare: SquareChevronRight,
  // States
  warn: TriangleAlert, info: Info, check: Check, checkCircle: CircleCheck, x: X, close: X, xCircle: CircleX,
  timer: Timer, lock: Lock,
  // Actions
  plus: Plus, minus: Minus, edit: Pencil, save: Save, trash: Trash2, undo: Undo2, refresh: RefreshCw,
  replace: RefreshCcw, shuffle: Shuffle, download: Download, upload: Upload, share: Share2, link: Link,
  copy: Copy, qr: QrCode, external: ExternalLink, search: Search, settings: Settings, menu: Menu, dots: Ellipsis, imagePlus: ImagePlus,
  eye: Eye, eyeOff: EyeOff, play: Play, pause: Pause, stop: Square,
  // Things
  phone: Smartphone, image: Image, note: FileText, trophy: Trophy, ballot: Vote, users: Users, user: User,
  presenter: Presentation, bulb: Lightbulb, home: House, palette: Palette,
  // App shell navigation
  calendar: Calendar, globe: Globe, shield: ShieldCheck, grid: LayoutGrid,
  // Style guide
  book: BookOpen, type: Type, spacing: MoveHorizontal, corners: SquareDashed, box: Box, shapes: Shapes,
  // Rankings
  medal: Award, ranking: ListOrdered, podium: ChartNoAxesColumn,
  // Votes
  funny: Laugh, best: Star,
};

export function Icon({ name, size = 18, color = 'currentColor', strokeWidth, fill = 'none', style, title }) {
  const Glyph = ICONS[name];
  if (!Glyph) {
    if (import.meta.env.DEV) console.warn(`<Icon>: unknown name "${name}"`);
    return null;
  }
  return (
    <Glyph
      size={size}
      color={color}
      fill={fill}
      strokeWidth={strokeWidth ?? 2}
      data-sw={strokeWidth != null ? '' : undefined}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: '-0.15em', ...style }}
    >
      {title && <title>{title}</title>}
    </Glyph>
  );
}

// Text with an icon in front of it, lined up (for buttons and chips).
export function IconText({ name, children, size = 18, color, gap = 6, style }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap, ...style }}>
      <Icon name={name} size={size} color={color} />
      {children}
    </span>
  );
}
