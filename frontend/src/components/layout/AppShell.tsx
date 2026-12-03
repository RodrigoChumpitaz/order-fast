import { Link, NavLink, Outlet, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { useCartStore, cartItemCount } from "@/stores/cartStore";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { NotificationBell } from "@/features/notifications/NotificationBell";

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium transition-colors ${isActive ? "text-primary" : "text-muted hover:text-ink"}`;

export function AppShell() {
  const { session, profile, signOut } = useAuth();
  const lines = useCartStore((state) => state.lines);
  const [searchParams] = useSearchParams();
  const mesa = searchParams.get("mesa");
  const count = cartItemCount(lines);
  // La carta usa todo el ancho para mostrar hasta cinco productos por fila
  const widthClass = useLocation().pathname === "/carta" ? "max-w-7xl" : "max-w-5xl";

  const isStaff = profile?.role === "STAFF" || profile?.role === "ADMIN";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className={`mx-auto flex ${widthClass} flex-wrap items-center justify-between gap-3 px-4 py-4`}>
          <Link to={mesa ? `/carta?mesa=${mesa}` : "/carta"} className="font-display text-xl font-bold text-ink">
            OrderFast
          </Link>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <NavLink to={mesa ? `/carta?mesa=${mesa}` : "/carta"} className={NAV_LINK_CLASS}>
              Carta
            </NavLink>
            {isStaff && (
              <>
                <NavLink to="/staff/pedidos" className={NAV_LINK_CLASS}>
                  Pedidos
                </NavLink>
                <NavLink to="/staff/nuevo-pedido" className={NAV_LINK_CLASS}>
                  Nuevo pedido
                </NavLink>
                <NavLink to="/staff/resenas" className={NAV_LINK_CLASS}>
                  Reseñas
                </NavLink>
              </>
            )}
            {profile?.role === "ADMIN" && (
              <>
                <NavLink to="/admin/productos" className={NAV_LINK_CLASS}>
                  Productos
                </NavLink>
                <NavLink to="/admin/categorias" className={NAV_LINK_CLASS}>
                  Categorías
                </NavLink>
                <NavLink to="/admin/mesas" className={NAV_LINK_CLASS}>
                  Mesas
                </NavLink>
                <NavLink to="/admin/usuarios" className={NAV_LINK_CLASS}>
                  Usuarios
                </NavLink>
                <NavLink to="/admin/fidelizacion" className={NAV_LINK_CLASS}>
                  Fidelización
                </NavLink>
              </>
            )}
            {!isStaff && (
              <NavLink to={mesa ? `/carrito?mesa=${mesa}` : "/carrito"} className={NAV_LINK_CLASS}>
                Carrito{count > 0 ? ` (${count})` : ""}
              </NavLink>
            )}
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
