import {
  ChartColumn,
  LayoutDashboard,
  Armchair,
  BookOpen,
  ClipboardList,
  Gift,
  LayoutGrid,
  MessageSquareText,
  SquarePlus,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/types";

export interface AdminNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export interface AdminNavGroup {
  title: string;
  roles: Role[];
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "General",
    roles: ["ADMIN"],
    items: [
      { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin/reportes", label: "Reportes", icon: ChartColumn },
    ],
  },
  {
    title: "Operación",
    roles: ["STAFF", "ADMIN"],
    items: [
      { to: "/staff/pedidos", label: "Pedidos", icon: ClipboardList },
      { to: "/staff/nuevo-pedido", label: "Nuevo pedido", icon: SquarePlus },
      { to: "/staff/resenas", label: "Reseñas", icon: MessageSquareText },
    ],
  },
  {
    title: "Catálogo",
    roles: ["ADMIN"],
    items: [
      { to: "/admin/productos", label: "Productos", icon: UtensilsCrossed },
      { to: "/admin/categorias", label: "Categorías", icon: LayoutGrid },
    ],
  },
  {
    title: "Local",
    roles: ["ADMIN"],
    items: [{ to: "/admin/mesas", label: "Mesas", icon: Armchair }],
  },
  {
    title: "Administración",
    roles: ["ADMIN"],
    items: [
      { to: "/admin/usuarios", label: "Usuarios", icon: Users },
      { to: "/admin/fidelizacion", label: "Fidelización", icon: Gift },
    ],
  },
  {
    title: "Vista cliente",
    roles: ["STAFF", "ADMIN"],
    items: [{ to: "/carta", label: "Ver carta", icon: BookOpen }],
  },
];

/** Pantalla inicial de cada rol del panel */
export function panelHome(role: Role): string {
  return role === "ADMIN" ? "/admin/dashboard" : "/staff/pedidos";
}

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  STAFF: "Personal",
  CUSTOMER: "Cliente",
};
