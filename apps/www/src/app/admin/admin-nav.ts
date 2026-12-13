import type { LucideIcon } from "lucide-react";
import {
  Activity,
  FileText,
  Package,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Users,
  Warehouse,
} from "lucide-react";

export type AdminNavItem = {
  label: string;
  href: string;
};

/**
 * A main category with an icon. A category with `href` is a single link (no
 * subcategories); otherwise its `items` are the subcategory links.
 */
export type AdminNavGroup = {
  title: string;
  icon: LucideIcon;
  href?: string;
  items: AdminNavItem[];
};

/** Shared by the desktop sidebar and the mobile menu. */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "Přehled",
    icon: Warehouse,
    href: "/admin",
    items: [],
  },
  {
    title: "Produkty",
    icon: Package,
    href: "/admin/produkty",
    items: [],
  },
  {
    title: "Objednávky",
    icon: ShoppingCart,
    href: "/admin/objednavky",
    items: [],
  },
  {
    title: "Zákazníci",
    icon: Users,
    href: "/admin/zakaznici",
    items: [],
  },
  {
    title: "Hledání",
    icon: Search,
    href: "/admin/hledani",
    items: [],
  },
  {
    title: "Provoz API",
    icon: Activity,
    href: "/admin/logy",
    items: [],
  },
  {
    title: "Obsah webu",
    icon: FileText,
    items: [
      { label: "Patička", href: "/admin/paticka" },
      { label: "Právní stránky", href: "/admin/stranky" },
      { label: "Měření a cookies", href: "/admin/mereni" },
    ],
  },
  {
    title: "Nastavení & řízení portálu",
    icon: SlidersHorizontal,
    items: [
      { label: "Zdroj skladu", href: "/admin/zdroj-skladu" },
      { label: "Pravidla zobrazení", href: "/admin/pravidla" },
      { label: "Šablony detailu", href: "/admin/sablony" },
      { label: "Doprava a platba", href: "/admin/doprava" },
      { label: "Poptávkový formulář", href: "/admin/poptavky" },
    ],
  },
];
