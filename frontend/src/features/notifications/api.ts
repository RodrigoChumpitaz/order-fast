import { api, type ApiSuccess } from "@/lib/api";
import type { AppNotification } from "@/types";

export async function fetchNotifications(): Promise<AppNotification[]> {
  const { data } = await api.get<ApiSuccess<AppNotification[]>>("/notifications/me");
  return data.data;
}

export async function fetchUnreadCount(): Promise<number> {
  const { data } = await api.get<ApiSuccess<{ count: number }>>("/notifications/me/unread-count");
  return data.data.count;
}

export async function markNotificationAsRead(id: string): Promise<void> {
  await api.patch(`/notifications/${id}/read`);
}

export async function markAllNotificationsAsRead(): Promise<void> {
  await api.patch("/notifications/read-all");
}
