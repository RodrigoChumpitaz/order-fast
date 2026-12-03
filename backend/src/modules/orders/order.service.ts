import mongoose from "mongoose";
import { OrderModel, type OrderActorType, type OrderDoc, type OrderType, type PaymentMethod } from "./order.model";
import { TableModel } from "../tables/table.model";
import { ProductModel } from "../products/product.model";
import { CouponModel } from "../loyalty/coupon.model";
import { CouponTemplateModel } from "../loyalty/couponTemplate.model";
import * as loyaltyService from "../loyalty/loyalty.service";
import type { Role, UserDoc } from "../users/user.model";
import { AppError, BusinessRuleError, ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { round2 } from "../../shared/utils/money";
import { generateAccessToken, matchesAccessToken } from "../../shared/utils/accessToken";
import { validateTransition, type OrderAction, type OrderStatus } from "./order.state-machine";
import { dispatchOrderEvent, notificationEvent } from "./order.events";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { isWriteConflictError } from "../../shared/utils/mongoErrors";
import { runTransaction } from "../../shared/utils/transaction";

interface CreateOrderItemInput {
  product: string;
  quantity: number;
}

interface CreateOrderInput {
  type: OrderType;
  table?: string;
  items: CreateOrderItemInput[];
  notes?: string;
  guestName?: string;
  guestPhone?: string;
  couponCode?: string;
}

export interface OrderActor {
  user?: UserDoc;
  // Credencial entregada al invitado al crear su pedido (header X-Order-Token)
  guestToken?: string;
}

function isStaffUser(user?: UserDoc) {
  return user?.role === "STAFF" || user?.role === "ADMIN";
}

function isOrderOwner(order: OrderDoc, user?: UserDoc) {
  return !!user && !!order.customer && order.customer.toString() === user._id.toString();
}

function isAuthorizedGuest(order: OrderDoc & { guestAccessTokenHash?: string | null }, guestToken?: string) {
  return !order.customer && matchesAccessToken(guestToken, order.guestAccessTokenHash);
}

// Pedido del propio comensal: cliente dueño o invitado con su credencial (no incluye al personal)
export async function getOwnOrder(id: string, actor: OrderActor) {
  const order = await OrderModel.findById(id).select("+guestAccessTokenHash");
  if (!order || (!isOrderOwner(order, actor.user) && !isAuthorizedGuest(order, actor.guestToken))) {
    throw new NotFoundError("Pedido no encontrado.");
  }
  return order;
}

const STATUS_MESSAGES: Record<OrderStatus, string> = {
  PENDING: "Tu pedido fue creado.",
  CONFIRMED: "Tu pago fue confirmado, tu pedido entra a la cola.",
  PREPARING: "Tu pedido está siendo preparado.",
  READY: "Tu pedido está listo.",
  DELIVERED: "Tu pedido fue entregado. ¡Gracias por tu compra!",
  CANCELLED: "Tu pedido fue cancelado.",
  REFUNDED: "Se procesó un reembolso de tu pedido.",
};

export async function createOrder(input: CreateOrderInput, user?: UserDoc) {
  const isCustomerSelfOrder = !!user && user.role === "CUSTOMER";

  if (!isCustomerSelfOrder && !input.guestName) {
    throw new BusinessRuleError("El campo 'guestName' es obligatorio para pedidos sin iniciar sesión.");
  }
  if (input.couponCode && !isCustomerSelfOrder) {
    throw new BusinessRuleError("Debes iniciar sesión para usar un cupón.");
  }

  let table = null;
  if (input.type === "DINE_IN") {
    table = await TableModel.findById(input.table);
    if (!table || !table.isActive) throw new NotFoundError("Mesa no encontrada.");
  }

  const productIds = input.items.map((item) => item.product);
  const products = await ProductModel.find({ _id: { $in: productIds }, isActive: true });
  const productMap = new Map(products.map((product) => [product.id, product]));

  const items = input.items.map((item) => {
    const product = productMap.get(item.product);
    if (!product) throw new NotFoundError(`Producto ${item.product} no encontrado.`);
    if (!product.isAvailable) throw new BusinessRuleError(`El producto '${product.name}' no está disponible.`);
    if (product.stock !== null && product.stock !== undefined && product.stock < item.quantity) {
      throw new BusinessRuleError(`Ya no tenemos suficientes unidades de '${product.name}' disponibles ahora mismo. Reduce la cantidad e inténtalo de nuevo.`);
    }
    return {
      product: product._id,
      productName: product.name,
      unitPrice: product.price,
      quantity: item.quantity,
      subtotal: round2(product.price * item.quantity),
    };
  });

  const subtotal = round2(items.reduce((sum, item) => sum + item.subtotal, 0));

  let coupon = null;
  let discount = 0;
  if (input.couponCode && user) {
    coupon = await CouponModel.findOne({ uniqueCode: input.couponCode, customer: user._id });
    if (!coupon || coupon.status !== "AVAILABLE" || coupon.expiresAt <= new Date()) {
      throw new BusinessRuleError("Cupón no válido o expirado.");
    }
    const template = await CouponTemplateModel.findById(coupon.template);
    if (!template) throw new NotFoundError("Recompensa del cupón no encontrada.");
    discount =
      template.discountType === "PERCENTAGE" ? round2(subtotal * (template.discountValue / 100)) : template.discountValue;
    discount = Math.min(discount, subtotal);
  }

  const total = round2(subtotal - discount);
  const guestAccess = isCustomerSelfOrder ? null : generateAccessToken();

  // Se reintenta sola si otro pedido toca el mismo producto o cupón a la vez (conflicto pasajero)
  const order = await runTransaction(async (session) => {
    for (const item of items) {
      const product = productMap.get(item.product.toString());
      if (product && product.stock !== null && product.stock !== undefined) {
        const updated = await ProductModel.findOneAndUpdate(
          { _id: product._id, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { session, new: true },
        );
        if (!updated) throw new BusinessRuleError(`Ya no tenemos suficientes unidades de '${product.name}' disponibles ahora mismo. Reduce la cantidad e inténtalo de nuevo.`);
      }
    }

    const [created] = await OrderModel.create(
      [
        {
          customer: isCustomerSelfOrder ? user!._id : null,
          guestName: isCustomerSelfOrder ? "" : input.guestName,
          guestPhone: isCustomerSelfOrder ? "" : (input.guestPhone ?? ""),
          guestAccessTokenHash: guestAccess?.hash ?? null,
          type: input.type,
          table: table?._id ?? null,
          items,
          subtotal,
          discount,
          appliedCoupon: coupon?._id ?? null,
          total,
          status: "PENDING",
          statusHistory: [
            {
              status: "PENDING",
              comment: "Pedido creado",
              updatedBy: user?._id ?? null,
              actorType: user ? user.role : "GUEST",
            },
          ],
          notes: input.notes ?? "",
          expiresAt: new Date(Date.now() + env.ORDER_PENDING_TIMEOUT_MINUTES * 60_000),
        },
      ],
      { session },
    );

    // El cupón se marca usado solo si sigue disponible: dos pedidos simultáneos no pueden usarlo a la vez
    if (coupon) {
      const claimed = await CouponModel.findOneAndUpdate(
        { _id: coupon._id, status: "AVAILABLE", expiresAt: { $gt: new Date() } },
        { $set: { status: "USED", usedAt: new Date(), usedInOrder: created._id } },
        { session, new: true },
      );
      if (!claimed) throw new BusinessRuleError("Cupón no válido o expirado.");
    }

    if (table) {
      await TableModel.updateOne({ _id: table._id }, { status: "OCCUPIED" }, { session });
    }

    return created;
  });

  dispatchOrderEvent({
    type: "REALTIME_BROADCAST",
    orderId: order._id.toString(),
    payload: { event: "new_order", data: { orderId: order._id.toString(), type: order.type } },
  });

  return { order, guestAccessToken: guestAccess?.token ?? null };
}

export async function listOrders(filters: { status?: OrderStatus; page?: number; limit?: number }) {
  const query: Record<string, unknown> = {};
  if (filters.status) query.status = filters.status;

  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;

  const [orders, total] = await Promise.all([
    OrderModel.find(query)
      .populate("table")
      .populate("customer")
      .populate("items.product")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    OrderModel.countDocuments(query),
  ]);

  return { orders, total, page, limit };
}

// Pedidos hechos con la cuenta del cliente; los que hizo como invitado no están vinculados a ella
export async function listMyOrders(customerId: unknown, filters: { page?: number; limit?: number }) {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const query = { customer: customerId };

  const [orders, total] = await Promise.all([
    OrderModel.find(query)
      .populate({ path: "table", select: "number" })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    OrderModel.countDocuments(query),
  ]);

  return { orders: orders.map(toTrackingView), total, page, limit };
}

// Devuelve el pedido solo al personal, al cliente dueño o al invitado con su credencial.
// Cualquier otro caso responde 404 para no confirmar que el pedido existe.
export async function getOrderById(id: string, actor: OrderActor) {
  const order = await OrderModel.findById(id).select("+guestAccessTokenHash");
  if (!order) throw new NotFoundError("Pedido no encontrado.");

  if (isStaffUser(actor.user)) {
    return order.populate(["table", "customer", "items.product"]);
  }
  if (!isOrderOwner(order, actor.user) && !isAuthorizedGuest(order, actor.guestToken)) {
    throw new NotFoundError("Pedido no encontrado.");
  }
  return order.populate({ path: "table", select: "number" });
}

// Vista mínima del pedido para el comensal: sin datos del cliente ni información interna
export function toTrackingView(order: OrderDoc) {
  const table = order.table as unknown as { _id?: unknown; number?: number } | null;
  return {
    _id: order._id,
    type: order.type,
    table: table && typeof table === "object" && "number" in table ? { _id: table._id, number: table.number } : table,
    items: order.items.map((item) => ({
      productName: item.productName,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: item.subtotal,
    })),
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    pointsEarned: order.pointsEarned,
    paymentMethod: order.payment?.method ?? null,
    status: order.status,
    statusHistory: order.statusHistory.map((entry) => ({
      status: entry.status,
      date: entry.date,
      comment: entry.comment,
    })),
    notes: order.notes,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function presentOrder(order: OrderDoc, user?: UserDoc) {
  return isStaffUser(user) ? order : toTrackingView(order);
}

export async function transitionOrder(
  id: string,
  action: OrderAction,
  opts: {
    comment?: string;
    updatedBy?: string;
    actorType?: OrderActorType;
    onlyIfStatus?: OrderStatus;
    paymentMethod?: PaymentMethod;
  },
) {
  // Se reintenta sola ante conflictos pasajeros (p. ej. dos entregas del mismo cliente a la vez)
  const { order, nextStatus } = await runTransaction(async (session) => {
    const order = await OrderModel.findById(id).session(session);
    if (!order) throw new NotFoundError("Pedido no encontrado.");
    if (opts.onlyIfStatus && order.status !== opts.onlyIfStatus) {
      throw new BusinessRuleError(`El pedido ya no está en estado ${opts.onlyIfStatus}.`);
    }

    const nextStatus = validateTransition(order.status as OrderStatus, action);

    // Solo se reembolsa lo cobrado: un pedido cancelado antes de registrar el pago no tiene nada que devolver
    if (action === "refund" && order.status === "CANCELLED" && !order.payment?.method) {
      throw new BusinessRuleError("Este pedido se canceló antes de cobrarse: no hay nada que reembolsar.");
    }

    if (action === "cancel") {
      for (const item of order.items) {
        await ProductModel.updateOne(
          { _id: item.product, stock: { $ne: null } },
          { $inc: { stock: item.quantity } },
          { session },
        );
      }
      if (order.appliedCoupon) await loyaltyService.releaseCoupon(order.appliedCoupon, order._id, session);
    }

    if (action === "deliver" && order.customer) {
      const config = await loyaltyService.getLoyaltyConfig();
      const points = Math.floor(order.total * config.pointsPerCurrencyUnit);
      if (points > 0) {
        await loyaltyService.insertPointsMovement(order.customer, "PURCHASE_ACCRUAL", points, {
          order: order._id,
          description: "Puntos por compra",
          session,
        });
        order.pointsEarned = points;
      }
    }

    if (action === "refund" && order.customer && order.pointsEarned > 0) {
      await loyaltyService.reversePoints(order.customer, order.pointsEarned, { order: order._id, session });
    }

    if (action === "confirm" && opts.paymentMethod) {
      order.payment = {
        method: opts.paymentMethod,
        registeredAt: new Date(),
        registeredBy: opts.updatedBy ? new mongoose.Types.ObjectId(opts.updatedBy) : null,
      };
    }

    order.status = nextStatus;
    order.statusHistory.push({
      status: nextStatus,
      comment: opts.comment ?? "",
      updatedBy: opts.updatedBy ? new mongoose.Types.ObjectId(opts.updatedBy) : null,
      actorType: opts.actorType ?? null,
    });
    await order.save({ session });

    if ((nextStatus === "DELIVERED" || nextStatus === "CANCELLED" || nextStatus === "REFUNDED") && order.table) {
      const stillActive = await OrderModel.exists({
        table: order.table,
        _id: { $ne: order._id },
        status: { $nin: ["DELIVERED", "CANCELLED", "REFUNDED"] },
      }).session(session);
      if (!stillActive) {
        await TableModel.findByIdAndUpdate(order.table, { status: "FREE" }, { session });
      }
    }

    return { order, nextStatus };
  });

  if (order.customer) {
    dispatchOrderEvent(
      notificationEvent(order._id.toString(), order.customer.toString(), "Pedido actualizado", STATUS_MESSAGES[nextStatus]),
    );
  }

  dispatchOrderEvent({
    type: "REALTIME_BROADCAST",
    orderId: order._id.toString(),
    payload: { event: "order_status_changed", data: { orderId: order._id.toString(), status: nextStatus } },
  });

  return order;
}

export async function cancelOrder(id: string, actor: OrderActor, comment?: string) {
  const order = await OrderModel.findById(id).select("+guestAccessTokenHash");
  if (!order) throw new NotFoundError("Pedido no encontrado.");

  const isStaff = isStaffUser(actor.user);
  const isOwner = isOrderOwner(order, actor.user);
  const isGuest = !isStaff && !isOwner && isAuthorizedGuest(order, actor.guestToken);

  if (!isStaff && !isOwner && !isGuest) {
    throw new NotFoundError("Pedido no encontrado.");
  }
  if (!isStaff && order.status !== "PENDING") {
    throw new AppError("Solo se puede cancelar un pedido mientras está pendiente.", 422);
  }

  return transitionOrder(id, "cancel", {
    comment,
    updatedBy: isGuest ? undefined : actor.user?._id?.toString(),
    actorType: isGuest ? "GUEST" : (actor.user!.role as OrderActorType),
  });
}

const ACTION_ROLES: Partial<Record<OrderAction, Role[]>> = {
  confirm: ["STAFF", "ADMIN"],
  prepare: ["STAFF", "ADMIN"],
  markReady: ["STAFF", "ADMIN"],
  deliver: ["STAFF", "ADMIN"],
  refund: ["ADMIN"],
};

export async function updateOrderStatus(
  id: string,
  action: OrderAction,
  actor: OrderActor,
  comment?: string,
  paymentMethod?: PaymentMethod,
) {
  if (action === "cancel") {
    return cancelOrder(id, actor, comment);
  }

  const allowedRoles = ACTION_ROLES[action];
  if (!allowedRoles || !actor.user || !allowedRoles.includes(actor.user.role as Role)) {
    throw new ForbiddenError();
  }

  return transitionOrder(id, action, {
    comment,
    updatedBy: actor.user._id.toString(),
    actorType: actor.user.role as OrderActorType,
    paymentMethod,
  });
}

// Cancela los pedidos PENDING cuyo plazo venció. Es idempotente: cada cancelación se hace en una
// transacción que vuelve a comprobar el estado, así que un pedido confirmado entre la búsqueda y la
// cancelación se respeta, y dos ejecuciones simultáneas no devuelven el stock dos veces.
export async function expireStaleOrders(now = new Date(), limit = 100) {
  const legacyCutoff = new Date(now.getTime() - env.ORDER_PENDING_TIMEOUT_MINUTES * 60_000);
  const stale = await OrderModel.find({
    status: "PENDING",
    $or: [{ expiresAt: { $lte: now } }, { expiresAt: null, createdAt: { $lte: legacyCutoff } }],
  })
    .select("_id")
    .limit(limit)
    .lean();

  let cancelled = 0;
  for (const { _id } of stale) {
    try {
      await transitionOrder(_id.toString(), "cancel", {
        comment: "Cancelado automáticamente por superar el tiempo de espera",
        actorType: "SYSTEM",
        onlyIfStatus: "PENDING",
      });
      cancelled++;
    } catch (error) {
      if (!(error instanceof AppError) && !isWriteConflictError(error)) {
        logger.error({ err: error, orderId: _id.toString() }, "No se pudo cancelar el pedido vencido");
      }
    }
  }
  return { found: stale.length, cancelled };
}

export async function getWaitEstimate() {
  const activeOrders = await OrderModel.countDocuments({ status: { $in: ["CONFIRMED", "PREPARING"] } });
  const estimatedMinutes = activeOrders * env.AVERAGE_PREP_MINUTES;
  return { activeOrders, estimatedMinutes };
}
