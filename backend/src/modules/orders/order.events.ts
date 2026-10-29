import mongoose from "mongoose";
import { waitUntil } from "@vercel/functions";
import { broadcastRealtimeEvent } from "../../config/realtime";
import { logger } from "../../config/logger";
import { withRetry } from "../../shared/utils/retry";
import * as notificationService from "../notifications/notification.service";
import { FailedEventModel } from "./failedEvent.model";

export const ORDERS_REALTIME_TOPIC = "orders";
export const MAX_EVENT_ATTEMPTS = 5;

export type OrderEvent =
  | {
      type: "REALTIME_BROADCAST";
      orderId: string;
      payload: { event: "new_order" | "order_status_changed"; data: Record<string, unknown> };
    }
  | {
      type: "NOTIFICATION";
      orderId: string;
      // notificationId se fija al crear el evento para que los reintentos no dupliquen la notificación
      payload: { notificationId: string; userId: string; title: string; message: string };
    };

export function notificationEvent(orderId: string, userId: string, title: string, message: string): OrderEvent {
  return {
    type: "NOTIFICATION",
    orderId,
    payload: { notificationId: new mongoose.Types.ObjectId().toString(), userId, title, message },
  };
}

async function deliver(event: OrderEvent) {
  if (event.type === "REALTIME_BROADCAST") {
    await broadcastRealtimeEvent(ORDERS_REALTIME_TOPIC, event.payload.event, event.payload.data);
    return;
  }
  const { notificationId, userId, title, message } = event.payload;
  await notificationService.createNotificationOnce(notificationId, userId, "ORDER_UPDATED", title, message, event.orderId);
}

async function deliverOrStore(event: OrderEvent) {
  try {
    await withRetry(() => deliver(event));
  } catch (error) {
    logger.error({ err: error, orderId: event.orderId, eventType: event.type }, "No se pudo entregar el evento del pedido");
    await FailedEventModel.create({
      type: event.type,
      order: event.orderId,
      payload: event.payload,
      lastError: String(error instanceof Error ? error.message : error),
    }).catch((storeError) =>
      logger.error({ err: storeError, orderId: event.orderId, eventType: event.type }, "No se pudo registrar el evento fallido"),
    );
  }
}

// Se ejecuta después de responder; en Vercel waitUntil mantiene viva la función hasta terminar
export function dispatchOrderEvent(event: OrderEvent) {
  waitUntil(deliverOrStore(event));
}

export async function retryFailedEvents(limit = 50) {
  const pending = await FailedEventModel.find({ resolvedAt: null, attempts: { $lt: MAX_EVENT_ATTEMPTS } })
    .sort({ createdAt: 1 })
    .limit(limit);

  let delivered = 0;
  for (const failed of pending) {
    try {
      await deliver({ type: failed.type, orderId: failed.order.toString(), payload: failed.payload } as OrderEvent);
      failed.resolvedAt = new Date();
      delivered++;
    } catch (error) {
      failed.lastError = String(error instanceof Error ? error.message : error);
      if (failed.attempts + 1 >= MAX_EVENT_ATTEMPTS) {
        logger.error({ orderId: failed.order.toString(), eventType: failed.type }, "Evento del pedido descartado tras agotar reintentos");
      }
    }
    failed.attempts += 1;
    await failed.save();
  }
  return { pending: pending.length, delivered };
}
