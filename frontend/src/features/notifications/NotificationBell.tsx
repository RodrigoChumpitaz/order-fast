import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { fetchUnreadCount } from "./api";

export function NotificationBell() {
  const unreadQuery = useQuery({
    queryKey: ["notifications-unread"],
    queryFn: fetchUnreadCount,
    refetchInterval: 30_000,
  });
  const count = unreadQuery.data ?? 0;

  return (
    <NavLink to="/notificaciones" className="relative text-muted hover:text-ink" aria-label="Notificaciones">
      <Bell size={18} />
      {count > 0 && (
        <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </NavLink>
  );
}
