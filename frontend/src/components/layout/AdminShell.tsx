import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Bell, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X, type LucideIcon } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { useThemeStore } from "@/stores/themeStore";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { fetchUnreadCount } from "@/features/notifications/api";
import { ADMIN_NAV, panelHome, ROLE_LABELS } from "./adminNav";

const COLLAPSED_KEY = "orderfast-sidebar-collapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function useUnreadCount() {
  // Misma queryKey que NotificationBell: comparten caché
  const query = useQuery({ queryKey: ["notifications-unread"], queryFn: fetchUnreadCount, refetchInterval: 30_000 });
  return query.data ?? 0;
}

interface SidebarLinkProps {
  to: string;
  label: string;
  icon: LucideIcon;
  collapsed: boolean;
  badge?: number;
}

function SidebarLink({ to, label, icon: Icon, collapsed, badge = 0 }: SidebarLinkProps) {
  return (
    <NavLink
      to={to}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        clsx(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
          collapsed && "justify-center px-0",
          isActive ? "bg-primary/10 text-primary" : "text-muted hover:bg-background hover:text-ink",
        )
      }
    >
      <span className="relative flex shrink-0">
        <Icon size={20} strokeWidth={1.75} />
        {badge > 0 && collapsed && (
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface" />
        )}
      </span>
      <span className={clsx("truncate", collapsed && "sr-only")}>{label}</span>
      {badge > 0 && !collapsed && (
        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-foreground">
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </NavLink>
  );
}

function SidebarButton({
  label,
  icon: Icon,
  collapsed,
  onClick,
  danger,
}: {
  label: string;
  icon: LucideIcon;
  collapsed: boolean;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={clsx(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
        collapsed && "justify-center px-0",
        danger ? "text-muted hover:bg-status-cancelled/10 hover:text-status-cancelled" : "text-muted hover:bg-background hover:text-ink",
      )}
    >
      <Icon size={20} strokeWidth={1.75} className="shrink-0" />
      <span className={clsx("truncate", collapsed && "sr-only")}>{label}</span>
    </button>
  );
}

/** Contenido del menú: lo usan la barra lateral (escritorio) y el menú a pantalla completa (móvil). */
function NavContent({ collapsed }: { collapsed: boolean }) {
  const { profile, signOut } = useAuth();
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const unread = useUnreadCount();

  if (!profile) return null;
  const groups = ADMIN_NAV.filter((group) => group.roles.includes(profile.role));
  const displayName = profile.name || profile.email;

  return (
    <>
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Menú del panel">
        {groups.map((group, index) => (
          <div key={group.title} className={clsx(index > 0 && "mt-5")}>
            {collapsed ? (
              index > 0 && <div className="mx-2 mb-3 border-t border-border" />
            ) : (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{group.title}</p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <SidebarLink {...item} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-0.5 border-t border-border px-3 py-3">
        <SidebarLink to="/notificaciones" label="Notificaciones" icon={Bell} collapsed={collapsed} badge={unread} />
        <SidebarButton
          label={theme === "dark" ? "Modo claro" : "Modo oscuro"}
          icon={theme === "dark" ? Sun : Moon}
          collapsed={collapsed}
          onClick={toggleTheme}
        />
      </div>

      <div className="border-t border-border px-3 py-3">
        <div className={clsx("mb-1 flex items-center gap-3 px-3 py-1.5", collapsed && "justify-center px-0")} title={collapsed ? displayName : undefined}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold uppercase text-primary">
            {displayName.charAt(0)}
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{displayName}</p>
              <p className="truncate text-xs text-muted">{ROLE_LABELS[profile.role]}</p>
            </div>
          )}
        </div>
        <SidebarButton label="Cerrar sesión" icon={LogOut} collapsed={collapsed} onClick={signOut} danger />
      </div>
    </>
  );
}

export function AdminShell() {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const { pathname } = useLocation();
  // El menú móvil queda abierto solo en la ruta donde se abrió: al navegar se cierra solo
  const [mobileOpenAt, setMobileOpenAt] = useState<string | null>(null);
  const mobileOpen = mobileOpenAt === pathname;
  const setMobileOpen = (open: boolean) => setMobileOpenAt(open ? pathname : null);
  const unread = useUnreadCount();
  const { profile } = useAuth();
  const home = profile ? panelHome(profile.role) : "/staff/pedidos";

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }

  // Con el menú móvil abierto: bloquear el scroll de fondo y cerrar con Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMobileOpenAt(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* Escritorio: barra lateral replegable */}
      <aside
        className={clsx(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex",
          collapsed ? "w-[4.5rem]" : "w-64",
        )}
      >
        <div className={clsx("flex h-16 items-center border-b border-border px-3", collapsed ? "justify-center" : "justify-between")}>
          {!collapsed && (
            <Link to={home} className="px-3 font-display text-xl font-bold text-ink">
              OrderFast
            </Link>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
            title={collapsed ? "Expandir menú" : "Contraer menú"}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-background hover:text-ink"
          >
            {collapsed ? <PanelLeftOpen size={20} strokeWidth={1.75} /> : <PanelLeftClose size={20} strokeWidth={1.75} />}
          </button>
        </div>
        <NavContent collapsed={collapsed} />
      </aside>

      {/* Móvil: barra superior con botón de menú */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Abrir menú"
          aria-expanded={mobileOpen}
          className="relative -ml-2 flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-background"
        >
          <Menu size={22} />
          {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface" />}
        </button>
        <Link to={home} className="font-display text-lg font-bold text-ink">
          OrderFast
        </Link>
        <span className="w-10" aria-hidden />
      </header>

      {/* Móvil: menú a pantalla completa */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-surface lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
            <span className="font-display text-lg font-bold text-ink">OrderFast</span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Cerrar menú"
              className="-mr-2 flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-background"
            >
              <X size={22} />
            </button>
          </div>
          <NavContent collapsed={false} />
        </div>
      )}

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
      <ToastContainer />
    </div>
  );
}
