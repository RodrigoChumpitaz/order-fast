import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { BookOpen, LogIn, LogOut, Menu, Moon, ShoppingBag, Sun, UserRound, X, type LucideIcon } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { useCartStore, cartItemCount } from "@/stores/cartStore";
import { useThemeStore } from "@/stores/themeStore";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { AdminShell } from "./AdminShell";

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium transition-colors ${isActive ? "text-primary" : "text-muted hover:text-ink"}`;

const MENU_ITEM_CLASS = "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-base font-medium transition-colors";

function MenuLink({ to, label, icon: Icon, badge }: { to: string; label: string; icon: LucideIcon; badge?: number }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        clsx(MENU_ITEM_CLASS, isActive ? "bg-primary/10 text-primary" : "text-ink hover:bg-background")
      }
    >
      <Icon size={20} strokeWidth={1.75} />
      {label}
      {!!badge && (
        <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-primary-foreground">
          {badge}
        </span>
      )}
    </NavLink>
  );
}

/** Móvil: barra compacta (logo, carrito, campana, ☰) y menú a pantalla completa. El carrito queda siempre a la vista. */
function CustomerMobileNav({ mesa, count }: { mesa: string | null; count: number }) {
  const { session, profile, signOut } = useAuth();
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const { pathname } = useLocation();
  // El menú queda abierto solo en la ruta donde se abrió: al navegar se cierra solo
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const withMesa = (path: string) => (mesa ? `${path}?mesa=${mesa}` : path);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpenAt(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <div className="flex items-center gap-1 md:hidden">
        <Link
          to={withMesa("/carrito")}
          aria-label={count > 0 ? `Carrito, ${count} productos` : "Carrito"}
          className="relative flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-background"
        >
          <ShoppingBag size={21} strokeWidth={1.75} />
          {count > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </Link>
        {profile && (
          <span className="flex h-10 w-10 items-center justify-center">
            <NotificationBell />
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpenAt(pathname)}
          aria-label="Abrir menú"
          aria-expanded={open}
          className="-mr-2 flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-background"
        >
          <Menu size={22} />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-surface md:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="flex h-[65px] shrink-0 items-center justify-between border-b border-border px-4">
            <span className="font-display text-xl font-bold text-ink">OrderFast</span>
            <button
              type="button"
              onClick={() => setOpenAt(null)}
              aria-label="Cerrar menú"
              className="-mr-2 flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-background"
            >
              <X size={22} />
            </button>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menú principal">
            <MenuLink to={withMesa("/carta")} label="Carta" icon={BookOpen} />
            <MenuLink to={withMesa("/carrito")} label="Carrito" icon={ShoppingBag} badge={count} />
            {profile?.role === "CUSTOMER" && <MenuLink to="/mi-cuenta" label="Mi cuenta" icon={UserRound} />}
          </nav>
          <div className="space-y-1 border-t border-border px-3 py-3">
            <button type="button" onClick={toggleTheme} className={clsx(MENU_ITEM_CLASS, "text-ink hover:bg-background")}>
              {theme === "dark" ? <Sun size={20} strokeWidth={1.75} /> : <Moon size={20} strokeWidth={1.75} />}
              {theme === "dark" ? "Modo claro" : "Modo oscuro"}
            </button>
            {session ? (
              <button
                type="button"
                onClick={signOut}
                className={clsx(MENU_ITEM_CLASS, "text-muted hover:bg-status-cancelled/10 hover:text-status-cancelled")}
              >
                <LogOut size={20} strokeWidth={1.75} />
                Cerrar sesión
              </button>
            ) : (
              <Link to="/login" className={clsx(MENU_ITEM_CLASS, "text-primary hover:bg-primary/10")}>
                <LogIn size={20} strokeWidth={1.75} />
                Ingresar
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function AppShell() {
  const { session, profile, signOut } = useAuth();
  const lines = useCartStore((state) => state.lines);
  const [searchParams] = useSearchParams();
  const mesa = searchParams.get("mesa");
  const count = cartItemCount(lines);
  // La carta usa todo el ancho para mostrar hasta cinco productos por fila
  const widthClass = useLocation().pathname === "/carta" ? "max-w-7xl" : "max-w-5xl";

  // El personal y los administradores usan el panel con menú lateral
  if (profile?.role === "STAFF" || profile?.role === "ADMIN") return <AdminShell />;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface md:static">
        <div className={`mx-auto flex ${widthClass} items-center justify-between gap-3 px-4 py-3 md:py-4`}>
          <Link to={mesa ? `/carta?mesa=${mesa}` : "/carta"} className="font-display text-xl font-bold text-ink">
            OrderFast
          </Link>
          <nav className="hidden items-center gap-x-5 md:flex">
            <NavLink to={mesa ? `/carta?mesa=${mesa}` : "/carta"} className={NAV_LINK_CLASS}>
              Carta
            </NavLink>
            <NavLink to={mesa ? `/carrito?mesa=${mesa}` : "/carrito"} className={NAV_LINK_CLASS}>
              Carrito{count > 0 ? ` (${count})` : ""}
            </NavLink>
            {profile?.role === "CUSTOMER" && (
              <NavLink to="/mi-cuenta" className={NAV_LINK_CLASS}>
                Mi cuenta
              </NavLink>
            )}
            {profile && <NotificationBell />}
            {session ? (
              <Button variant="secondary" onClick={signOut}>
                Salir
              </Button>
            ) : (
              <Link to="/login">
                <Button variant="secondary">Ingresar</Button>
              </Link>
            )}
            <ThemeToggle />
          </nav>
          <CustomerMobileNav mesa={mesa} count={count} />
        </div>
      </header>
      <main className={`mx-auto w-full ${widthClass} flex-1 px-4 py-8`}>
        <Outlet />
      </main>
      <footer className="border-t border-border px-4 py-5 text-center text-xs text-muted">
        <Link to={mesa ? `/privacidad?mesa=${mesa}` : "/privacidad"} className="hover:text-ink hover:underline">
          Aviso de privacidad
        </Link>
      </footer>
      <ToastContainer />
    </div>
  );
}
