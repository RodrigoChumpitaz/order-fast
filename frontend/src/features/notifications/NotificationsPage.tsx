import { Link } from "react-router-dom";
import { CheckCheck } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { formatDateTime } from "@/lib/format";
import { fetchNotifications, markAllNotificationsAsRead, markNotificationAsRead } from "./api";

// RF13: bandeja de notificaciones del usuario
export function NotificationsPage() {
  const queryClient = useQueryClient();
  const notificationsQuery = useQuery({ queryKey: ["notifications"], queryFn: fetchNotifications });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
  }

  const markOne = useMutation({ mutationFn: markNotificationAsRead, onSuccess: invalidate });
  const markAll = useMutation({ mutationFn: markAllNotificationsAsRead, onSuccess: invalidate });

  const notifications = notificationsQuery.data ?? [];
  const hasUnread = notifications.some((notification) => !notification.isRead);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 font-display text-2xl font-bold text-ink">Notificaciones</h1>
        {hasUnread && (
          // En móvil el texto corto evita que choque con el título
          <Button variant="secondary" onClick={() => markAll.mutate()} disabled={markAll.isPending} className="shrink-0 px-3">
            <CheckCheck size={16} aria-hidden />
            <span className="sm:hidden">Marcar leídas</span>
            <span className="hidden sm:inline">Marcar todas como leídas</span>
          </Button>
        )}
      </div>

      {notificationsQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {notificationsQuery.data && notifications.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">No tienes notificaciones.</p>
      )}

      <div className="flex flex-col gap-2">
        {notifications.map((notification) => (
          <div
            key={notification._id}
            className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${
              notification.isRead ? "border-border bg-surface" : "border-primary bg-surface"
            }`}
          >
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-ink">{notification.title}</p>
              <p className="text-sm text-muted">{notification.message}</p>
              <div className="flex gap-3 text-xs text-muted">
                <span>{formatDateTime(notification.createdAt)}</span>
                {notification.order && (
                  <Link to={`/pedido/${notification.order}`} className="font-medium text-primary hover:underline">
                    Ver pedido
                  </Link>
                )}
              </div>
            </div>
            {!notification.isRead && (
              <Button
                variant="ghost"
                onClick={() => markOne.mutate(notification._id)}
                disabled={markOne.isPending}
                className="shrink-0 whitespace-nowrap px-2 text-primary"
              >
                Marcar leída
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
