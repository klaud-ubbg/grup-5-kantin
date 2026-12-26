import type { OrderWithDetails } from '../types';

/** Public JSON shape of an order — safe to show to customers and staff. */
export function toPublicOrder(order: OrderWithDetails, aheadCount = 0) {
  const active = order.status === 'received' || order.status === 'preparing';
  return {
    id: order.id,
    orderCode: order.orderCode,
    customerName: order.customerName,
    orderType: order.orderType,
    note: order.note,
    status: order.status,
    subtotal: order.subtotal,
    total: order.total,
    etaMinutes: order.etaMinutes,
    estimatedReadyAt: order.estimatedReadyAt,
    queueState: order.queueState,
    isFlagged: order.isFlagged,
    aheadCount: active ? aheadCount : 0,
    preparingAt: order.preparingAt,
    readyAt: order.readyAt,
    completedAt: order.completedAt,
    cancelledAt: order.cancelledAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items: order.items.map((item) => ({
      id: item.id,
      menuItemId: item.menuItemId,
      name: item.name,
      imageUrl: item.imageUrl,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      note: item.note,
    })),
    events: order.events.map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      actor: event.actor,
      note: event.note,
      createdAt: event.createdAt,
    })),
  };
}

export type PublicOrder = ReturnType<typeof toPublicOrder>;
