/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Icons: the Lucide drawings (ISC), as inline SVG. The presentation gives domain names ("schedule", "pos"); the map
 * below translates them to the drawing. An unknown name draws a circle, so the gap shows up on screen.
 */
import {
  BarChart3,
  Bold,
  Heading,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  Quote,
  RemoveFormatting,
  Strikethrough,
  Table,
  Underline,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Dog,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  PawPrint,
  Receipt,
  Scissors,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  Truck,
  Upload,
  Pencil,
  Star,
  Users,
  Wallet,
  Warehouse,
  X,
  type IconNode,
} from 'lucide';
import { For, type Element } from 'solid-js';

const ICONS: Record<string, IconNode> = {
  // store sections (presentation names, see restricted/sections.ts)
  dashboard: LayoutDashboard,
  schedule: Calendar,
  customers: Users,
  pets: PawPrint,
  pos: ShoppingCart,
  sales: Receipt,
  cash: Wallet,
  services: Scissors,
  products: Package,
  stock: Warehouse,
  suppliers: Truck,
  campaigns: Megaphone,
  reports: BarChart3,
  breeds: Dog,
  settings: Settings,
  // general
  menu: Menu,
  close: X,
  check: Check,
  search: Search,
  logout: LogOut,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevrons-left': ChevronsLeft,
  'chevrons-right': ChevronsRight,
  paw: PawPrint,
  upload: Upload,
  trash: Trash2,
  edit: Pencil,
  star: Star,
  // the rich editor's tools
  bold: Bold,
  italic: Italic,
  underline: Underline,
  strike: Strikethrough,
  heading: Heading,
  list: List,
  'ordered-list': ListOrdered,
  quote: Quote,
  link: Link,
  image: Image,
  table: Table,
  'clear-format': RemoveFormatting,
};

export type IconProps = {
  name: string;
  size?: number;
  class?: string;
  /** Text for screen readers; without it the icon is decorative. */
  label?: string;
};

/** An icon from the catalog. */
export function Icon(props: IconProps): Element {
  const node = () => ICONS[props.name] ?? Circle;
  return (
    <svg
      class={['icon', props.class]}
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
    >
      <For each={node()}>
        {(child) => {
          const [tag, attrs] = child;
          switch (tag) {
            case 'path':
              return <path {...attrs} />;
            case 'circle':
              return <circle {...attrs} />;
            case 'rect':
              return <rect {...attrs} />;
            case 'line':
              return <line {...attrs} />;
            case 'polyline':
              return <polyline {...attrs} />;
            case 'polygon':
              return <polygon {...attrs} />;
            case 'ellipse':
              return <ellipse {...attrs} />;
            default:
              return null;
          }
        }}
      </For>
    </svg>
  );
}
